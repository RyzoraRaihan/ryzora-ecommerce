-- Reserve refundable balance when a pending request is created, under the order row lock.
create or replace function private.create_admin_refund_pending(
  p_order_id uuid,
  p_amount numeric,
  p_refund_method text,
  p_reason text,
  p_notes text default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order public.orders%rowtype;
  v_reserved_total numeric(12,2);
  v_refund_id uuid;
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 9999999999.99 then
    raise exception 'Refund amount must be greater than zero';
  end if;
  if p_refund_method not in ('bkash','nagad','rocket','bank_transfer','cash','card','other') then
    raise exception 'Unsupported refund method';
  end if;
  if p_reason is null or length(trim(p_reason)) not between 3 and 500 then
    raise exception 'Refund reason must be between 3 and 500 characters';
  end if;
  if p_notes is not null and length(p_notes) > 2000 then
    raise exception 'Refund notes cannot exceed 2000 characters';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order was not found'; end if;
  if v_order.payment_status not in ('paid','partially_refunded') then
    raise exception 'Only paid or partially refunded orders can have a refund request';
  end if;

  select coalesce(sum(r.amount), 0) into v_reserved_total
  from public.refunds r
  where r.order_id = p_order_id and r.status in ('processed','pending');

  if v_reserved_total + p_amount > v_order.total_amount then
    raise exception 'Refund requests exceed the remaining refundable balance';
  end if;

  insert into public.refunds(order_id,amount,currency,refund_method,reason,notes,created_by,status)
  values (p_order_id,p_amount,v_order.currency,lower(p_refund_method),trim(p_reason),p_notes,auth.uid(),'pending')
  returning id into v_refund_id;

  return jsonb_build_object('refund_id',v_refund_id,'order_id',p_order_id,'status','pending',
    'reserved_refund_total',v_reserved_total+p_amount,
    'remaining_unreserved',greatest(v_order.total_amount-v_reserved_total-p_amount,0));
end;
$function$;

revoke all on function private.create_admin_refund_pending(uuid,numeric,text,text,text) from public, anon, authenticated;
grant execute on function private.create_admin_refund_pending(uuid,numeric,text,text,text) to authenticated;

create or replace function public.create_admin_refund_pending(
  p_order_id uuid,p_amount numeric,p_refund_method text,p_reason text,p_notes text default null
) returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.create_admin_refund_pending(p_order_id,p_amount,p_refund_method,p_reason,p_notes);
$function$;
revoke all on function public.create_admin_refund_pending(uuid,numeric,text,text,text) from public, anon;
grant execute on function public.create_admin_refund_pending(uuid,numeric,text,text,text) to authenticated;

-- Pending requests reserve the remaining balance; processing rechecks the reservation atomically.
create or replace function private.process_admin_refund(
  p_refund_id uuid,
  p_provider_reference text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_refund public.refunds%rowtype;
  v_order public.orders%rowtype;
  v_processed_total numeric(12,2);
  v_pending_other_total numeric(12,2);
  v_new_status text;
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception 'Admin access required to process refunds' using errcode = '42501';
  end if;
  if p_provider_reference is null or length(trim(p_provider_reference)) < 4 or length(trim(p_provider_reference)) > 128 then
    raise exception 'A valid refund transaction reference is required';
  end if;

  select * into v_refund from public.refunds where id = p_refund_id for update;
  if not found then raise exception 'Refund record not found'; end if;
  if v_refund.status <> 'pending' then raise exception 'Only pending refunds can be processed'; end if;

  select * into v_order from public.orders where id = v_refund.order_id for update;
  if not found then raise exception 'Related order not found'; end if;
  if v_order.payment_status not in ('paid','partially_refunded') then
    raise exception 'Only paid or partially refunded orders can be refunded';
  end if;
  if v_refund.currency <> v_order.currency then
    raise exception 'Refund currency must match the order currency';
  end if;

  select coalesce(sum(r.amount),0) into v_processed_total
  from public.refunds r where r.order_id=v_refund.order_id and r.status='processed' and r.id<>v_refund.id;
  select coalesce(sum(r.amount),0) into v_pending_other_total
  from public.refunds r where r.order_id=v_refund.order_id and r.status='pending' and r.id<>v_refund.id;

  if v_processed_total + v_pending_other_total + v_refund.amount > v_order.total_amount then
    raise exception 'Refund exceeds the remaining refundable balance after pending reservations';
  end if;

  update public.refunds set status='processed',provider_reference=trim(p_provider_reference),
    verified_by=auth.uid(),processed_at=now() where id=v_refund.id;
  v_processed_total := v_processed_total + v_refund.amount;
  v_new_status := case when v_processed_total >= v_order.total_amount then 'refunded' else 'partially_refunded' end;
  update public.orders set payment_status=v_new_status,updated_at=now() where id=v_order.id;

  return jsonb_build_object('refund_id',v_refund.id,'order_id',v_order.id,'payment_status',v_new_status,
    'processed_refund_total',v_processed_total,'pending_reserved_total',v_pending_other_total,
    'remaining_refundable',greatest(v_order.total_amount-v_processed_total-v_pending_other_total,0));
end;
$function$;
revoke all on function private.process_admin_refund(uuid,text) from public, anon, authenticated;
grant execute on function private.process_admin_refund(uuid,text) to authenticated;

create or replace function public.process_admin_refund(p_refund_id uuid,p_provider_reference text)
returns jsonb language sql security invoker set search_path = '' as $function$
  select private.process_admin_refund(p_refund_id,p_provider_reference);
$function$;
revoke all on function public.process_admin_refund(uuid,text) from public, anon;
grant execute on function public.process_admin_refund(uuid,text) to authenticated;
