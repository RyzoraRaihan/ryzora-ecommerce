create or replace function private.process_admin_refund(p_refund_id uuid, p_provider_reference text)
returns jsonb
language plpgsql
security definer
set search_path to ''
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

  if exists (
    select 1 from public.refunds r
    where r.status = 'processed'
      and r.refund_method = v_refund.refund_method
      and lower(trim(r.provider_reference)) = lower(trim(p_provider_reference))
      and r.id <> v_refund.id
  ) then
    raise exception 'This provider transaction reference has already been used for a processed refund with this method';
  end if;

  select coalesce(sum(r.amount),0) into v_processed_total
  from public.refunds r where r.order_id=v_refund.order_id and r.status='processed' and r.id<>v_refund.id;
  select coalesce(sum(r.amount),0) into v_pending_other_total
  from public.refunds r where r.order_id=v_refund.order_id and r.status='pending' and r.id<>v_refund.id;

  if v_processed_total + v_pending_other_total + v_refund.amount > v_order.total_amount then
    raise exception 'Refund exceeds the remaining refundable balance after pending reservations';
  end if;

  -- Validate an explicit payment link; otherwise auto-link only one matching captured payment.
  if v_refund.payment_id is not null then
    select * into v_payment
    from public.payments p
    where p.id = v_refund.payment_id
      and p.order_id = v_order.id
      and p.currency = v_order.currency
      and p.status in ('successful','refunded')
    for update;
    if not found then
      raise exception 'The linked payment does not match this order and currency or is not refundable';
    end if;
    v_linked_payment_id := v_payment.id;
  else
    select count(*) into v_payment_count
    from public.payments p
    where p.order_id=v_order.id and p.status in ('successful','refunded') and p.currency=v_order.currency;
    if v_payment_count = 1 then
      select * into v_payment
      from public.payments p
      where p.order_id=v_order.id and p.status in ('successful','refunded') and p.currency=v_order.currency
      limit 1 for update;
      v_linked_payment_id := v_payment.id;
    else
      v_linked_payment_id := null;
    end if;
  end if;

  if v_linked_payment_id is not null then
    select coalesce(sum(r.amount),0) into v_payment_refund_total
    from public.refunds r
    where r.payment_id=v_linked_payment_id and r.status='processed' and r.id<>v_refund.id;
    if v_payment_refund_total + v_refund.amount > v_payment.amount then
      raise exception 'Refund exceeds the linked captured payment amount';
    end if;
  end if;

  update public.refunds set status='processed',
    provider_reference=trim(p_provider_reference),
    payment_id=coalesce(v_refund.payment_id,v_linked_payment_id),
    verified_by=auth.uid(),processed_at=now()
  where id=v_refund.id;

  v_processed_total := v_processed_total + v_refund.amount;
  v_new_status := case when v_processed_total >= v_order.total_amount then 'refunded' else 'partially_refunded' end;
  update public.orders set payment_status=v_new_status,updated_at=now() where id=v_order.id;

  if v_linked_payment_id is not null then
    select coalesce(sum(r.amount),0) into v_payment_refund_total
    from public.refunds r where r.payment_id=v_linked_payment_id and r.status='processed';
    if v_payment_refund_total >= v_payment.amount then
      update public.payments set status='refunded' where id=v_linked_payment_id;
    end if;
  end if;

  return jsonb_build_object(
    'refund_id',v_refund.id,'order_id',v_order.id,'payment_id',v_linked_payment_id,
    'payment_status',v_new_status,'processed_refund_total',v_processed_total,
    'pending_reserved_total',v_pending_other_total,
    'remaining_refundable',greatest(v_order.total_amount-v_processed_total-v_pending_other_total,0)
  );
exception
  when unique_violation then
    raise exception 'This provider transaction reference has already been used for a processed refund with this method';
end;
$function$;
