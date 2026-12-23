alter table public.payments alter column user_id drop not null;

create unique index if not exists payments_successful_provider_reference_unique_idx
on public.payments (lower(provider), lower(trim(provider_transaction_id)))
where status = 'successful' and provider_transaction_id is not null;

create or replace function private.verify_admin_order_payment(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order public.orders%rowtype;
  v_existing public.payments%rowtype;
  v_method text;
  v_reference text;
  v_payment_id uuid;
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order was not found'; end if;
  if v_order.status in ('cancelled','refunded') then
    raise exception 'A cancelled or refunded order cannot be marked as paid';
  end if;
  if v_order.payment_status not in ('unpaid','pending','failed','paid') then
    raise exception 'This order payment status cannot be verified';
  end if;

  v_method := lower(trim(coalesce(v_order.payment_method,'')));
  v_reference := nullif(trim(coalesce(v_order.payment_reference,'')),'');

  if v_method in ('bkash','nagad','rocket') then
    if v_reference is null or length(v_reference) < 4 then
      raise exception 'Manual payment transaction ID is missing or invalid';
    end if;
  elsif v_method in ('cod','cash on delivery') then
    if v_order.status <> 'delivered' then
      raise exception 'Cash on Delivery can be verified only after delivery';
    end if;
    v_reference := null;
    v_method := 'cod';
  else
    raise exception 'Unsupported payment method for manual verification';
  end if;

  select * into v_existing
  from public.payments
  where order_id = v_order.id and status = 'successful'
  order by created_at desc limit 1
  for update;

  if found then
    if v_existing.amount <> v_order.total_amount
      or v_existing.currency <> v_order.currency
      or lower(coalesce(v_existing.provider,'')) <> v_method
      or lower(trim(coalesce(v_existing.provider_transaction_id,''))) <> lower(trim(coalesce(v_reference,''))) then
      raise exception 'A conflicting successful payment record already exists for this order';
    end if;
    if v_order.payment_status <> 'paid' then
      update public.orders set payment_status='paid',updated_at=now() where id=v_order.id;
    end if;
    return jsonb_build_object('payment_id',v_existing.id,'order_id',v_order.id,'status','successful','already_recorded',true);
  end if;

  if v_order.payment_status = 'paid' then
    raise exception 'Order is already marked paid but has no matching payment ledger entry. Reconcile manually before retrying';
  end if;

  insert into public.payments (
    order_id,user_id,provider,provider_transaction_id,amount,currency,status,paid_at,metadata
  ) values (
    v_order.id,v_order.user_id,v_method,v_reference,v_order.total_amount,v_order.currency,
    'successful',now(),jsonb_build_object('source','admin_verification','verified_by',auth.uid())
  ) returning id into v_payment_id;

  update public.orders set payment_status='paid',updated_at=now() where id=v_order.id;
  return jsonb_build_object('payment_id',v_payment_id,'order_id',v_order.id,'status','successful','already_recorded',false);
end;
$function$;

revoke all on function private.verify_admin_order_payment(uuid) from public, anon, authenticated;
grant execute on function private.verify_admin_order_payment(uuid) to authenticated;

create or replace function public.verify_admin_order_payment(p_order_id uuid)
returns jsonb
language sql
set search_path = ''
as $function$
  select private.verify_admin_order_payment(p_order_id);
$function$;

revoke all on function public.verify_admin_order_payment(uuid) from public, anon;
grant execute on function public.verify_admin_order_payment(uuid) to authenticated;
