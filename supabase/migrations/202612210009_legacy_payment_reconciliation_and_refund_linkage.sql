-- Legacy payment reconciliation is an explicit admin attestation, never an automatic backfill.
create or replace function private.reconcile_legacy_cod_payment(
  p_order_id uuid,
  p_confirm_cash_received boolean,
  p_admin_note text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order public.orders%rowtype;
  v_payment_id uuid;
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_confirm_cash_received is distinct from true then
    raise exception 'Confirm that the COD cash was actually received before reconciliation';
  end if;
  if p_admin_note is null or length(trim(p_admin_note)) < 5 or length(trim(p_admin_note)) > 1000 then
    raise exception 'A reconciliation note between 5 and 1000 characters is required';
  end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order was not found'; end if;
  if v_order.payment_status <> 'paid' or v_order.status <> 'delivered'
     or lower(trim(coalesce(v_order.payment_method,''))) not in ('cod','cash on delivery') then
    raise exception 'Only an already-paid, delivered COD order can use legacy COD reconciliation';
  end if;
  select id into v_payment_id from public.payments
  where order_id = v_order.id and status = 'successful' limit 1;
  if found then raise exception 'A successful payment ledger record already exists; review it instead of reconciling again'; end if;

  insert into public.payments (
    order_id,user_id,provider,provider_transaction_id,amount,currency,status,paid_at,metadata
  ) values (
    v_order.id,v_order.user_id,'cod',null,v_order.total_amount,v_order.currency,'successful',
    v_order.updated_at,
    jsonb_build_object('source','legacy_admin_reconciliation','reconciled_by',auth.uid(),
      'admin_note',trim(p_admin_note),'attested_cash_received',true)
  ) returning id into v_payment_id;
  return jsonb_build_object('payment_id',v_payment_id,'order_id',v_order.id,'status','successful');
end;
$function$;

revoke all on function private.reconcile_legacy_cod_payment(uuid,boolean,text) from public,anon,authenticated;
grant execute on function private.reconcile_legacy_cod_payment(uuid,boolean,text) to authenticated;

create or replace function public.reconcile_legacy_cod_payment(
  p_order_id uuid,p_confirm_cash_received boolean,p_admin_note text
)
returns jsonb language sql security invoker set search_path = ''
as $function$
  select private.reconcile_legacy_cod_payment(p_order_id,p_confirm_cash_received,p_admin_note);
$function$;
revoke all on function public.reconcile_legacy_cod_payment(uuid,boolean,text) from public,anon;
grant execute on function public.reconcile_legacy_cod_payment(uuid,boolean,text) to authenticated;

create or replace function private.process_admin_refund(p_refund_id uuid,p_provider_reference text)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare
  v_refund public.refunds%rowtype;
  v_order public.orders%rowtype;
  v_payment public.payments%rowtype;
  v_payment_count integer;
  v_processed_total numeric(12,2);
  v_pending_other_total numeric(12,2);
  v_payment_refund_total numeric(12,2);
  v_new_status text;
  v_linked_payment_id uuid;
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_provider_reference is null or length(trim(p_provider_reference)) < 4 or length(trim(p_provider_reference)) > 128 then
    raise exception 'A valid refund transaction reference is required';
  end if;
  select * into v_refund from public.refunds where id=p_refund_id for update;
  if not found then raise exception 'Refund record not found'; end if;
  if v_refund.status <> 'pending' then raise exception 'Only pending refunds can be processed'; end if;
  select * into v_order from public.orders where id=v_refund.order_id for update;
  if not found then raise exception 'Related order not found'; end if;
  if v_order.payment_status not in ('paid','partially_refunded') then
    raise exception 'Only paid or partially refunded orders can be refunded';
  end if;
  if v_refund.currency <> v_order.currency then
    raise exception 'Refund currency must match the order currency';
  end if;
  if exists (
    select 1 from public.refunds r where r.status='processed'
      and r.refund_method=v_refund.refund_method
      and lower(trim(r.provider_reference))=lower(trim(p_provider_reference))
      and r.id<>v_refund.id
  ) then raise exception 'This provider transaction reference has already been used for a processed refund with this method'; end if;

  select coalesce(sum(r.amount),0) into v_processed_total from public.refunds r
  where r.order_id=v_refund.order_id and r.status='processed' and r.id<>v_refund.id;
  select coalesce(sum(r.amount),0) into v_pending_other_total from public.refunds r
  where r.order_id=v_refund.order_id and r.status='pending' and r.id<>v_refund.id;
  if v_processed_total+v_pending_other_total+v_refund.amount>v_order.total_amount then
    raise exception 'Refund exceeds the remaining refundable balance after pending reservations';
  end if;

  select count(*) into v_payment_count from public.payments p
  where p.order_id=v_order.id and p.status='successful' and p.currency=v_order.currency;
  if v_payment_count=1 then
    select * into v_payment from public.payments p
    where p.order_id=v_order.id and p.status='successful' and p.currency=v_order.currency
    limit 1 for update;
    v_linked_payment_id:=v_payment.id;
    select coalesce(sum(r.amount),0) into v_payment_refund_total from public.refunds r
    where r.payment_id=v_payment.id and r.status='processed' and r.id<>v_refund.id;
    if v_payment_refund_total+v_refund.amount>v_payment.amount then
      raise exception 'Refund exceeds the linked captured payment amount';
    end if;
  else
    v_linked_payment_id:=null;
  end if;

  update public.refunds set status='processed',provider_reference=trim(p_provider_reference),
    payment_id=coalesce(v_refund.payment_id,v_linked_payment_id),verified_by=auth.uid(),processed_at=now()
  where id=v_refund.id;
  v_processed_total:=v_processed_total+v_refund.amount;
  v_new_status:=case when v_processed_total>=v_order.total_amount then 'refunded' else 'partially_refunded' end;
  update public.orders set payment_status=v_new_status,updated_at=now() where id=v_order.id;

  if v_linked_payment_id is not null then
    select coalesce(sum(r.amount),0) into v_payment_refund_total from public.refunds r
    where r.payment_id=v_linked_payment_id and r.status='processed';
    if v_payment_refund_total>=v_payment.amount then
      update public.payments set status='refunded' where id=v_linked_payment_id;
    end if;
  end if;

  return jsonb_build_object('refund_id',v_refund.id,'order_id',v_order.id,'payment_id',v_linked_payment_id,
    'payment_status',v_new_status,'processed_refund_total',v_processed_total,
    'pending_reserved_total',v_pending_other_total,
    'remaining_refundable',greatest(v_order.total_amount-v_processed_total-v_pending_other_total,0));
exception when unique_violation then
  raise exception 'This provider transaction reference has already been used for a processed refund with this method';
end;
$function$;
