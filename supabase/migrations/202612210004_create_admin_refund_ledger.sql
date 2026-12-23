-- Admin-only refund ledger with atomic refund processing and order payment reconciliation.
create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  payment_id uuid null references public.payments(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  currency char(3) not null default 'BDT',
  refund_method text not null check (refund_method in ('bkash','nagad','rocket','bank_transfer','cash','card','other')),
  provider_reference text null,
  reason text not null check (length(trim(reason)) between 3 and 500),
  notes text null check (notes is null or length(notes) <= 2000),
  status text not null default 'pending' check (status in ('pending','processed')),
  created_by uuid not null references auth.users(id) on delete restrict,
  verified_by uuid null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  processed_at timestamptz null,
  constraint refunds_processed_fields_check check (
    (status = 'pending' and verified_by is null and processed_at is null)
    or
    (status = 'processed' and verified_by is not null and processed_at is not null
      and provider_reference is not null and length(trim(provider_reference)) >= 4)
  )
);

create index refunds_order_id_created_at_idx on public.refunds(order_id, created_at desc);
create unique index refunds_provider_reference_unique_idx
  on public.refunds(refund_method, lower(provider_reference))
  where status = 'processed' and provider_reference is not null;

alter table public.refunds enable row level security;
revoke all on public.refunds from anon, authenticated;
grant select, insert on public.refunds to authenticated;

create policy refunds_admin_read
  on public.refunds for select to authenticated
  using ((select private.is_admin()));

create policy refunds_admin_create_pending
  on public.refunds for insert to authenticated
  with check (
    (select private.is_admin())
    and created_by = (select auth.uid())
    and status = 'pending'
    and verified_by is null
    and processed_at is null
  );

create or replace function public.process_admin_refund(
  p_refund_id uuid,
  p_provider_reference text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_refund public.refunds%rowtype;
  v_order public.orders%rowtype;
  v_processed_total numeric(12,2);
  v_new_status text;
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception 'Admin access required to process refunds' using errcode = '42501';
  end if;

  if p_provider_reference is null
     or length(trim(p_provider_reference)) < 4
     or length(trim(p_provider_reference)) > 128 then
    raise exception 'A valid refund transaction reference is required';
  end if;

  select * into v_refund
  from public.refunds
  where id = p_refund_id
  for update;

  if not found then
    raise exception 'Refund record not found';
  end if;
  if v_refund.status <> 'pending' then
    raise exception 'Only pending refunds can be processed';
  end if;

  select * into v_order
  from public.orders
  where id = v_refund.order_id
  for update;

  if not found then
    raise exception 'Related order not found';
  end if;
  if v_order.payment_status not in ('paid','partially_refunded') then
    raise exception 'Only paid or partially refunded orders can be refunded';
  end if;
  if v_refund.currency <> v_order.currency then
    raise exception 'Refund currency must match the order currency';
  end if;

  select coalesce(sum(r.amount), 0)
    into v_processed_total
  from public.refunds r
  where r.order_id = v_refund.order_id
    and r.status = 'processed'
    and r.id <> v_refund.id;

  if v_processed_total + v_refund.amount > v_order.total_amount then
    raise exception 'Refund exceeds the remaining refundable amount';
  end if;

  update public.refunds
  set status = 'processed',
      provider_reference = trim(p_provider_reference),
      verified_by = auth.uid(),
      processed_at = now()
  where id = v_refund.id;

  v_processed_total := v_processed_total + v_refund.amount;
  v_new_status := case
    when v_processed_total >= v_order.total_amount then 'refunded'
    else 'partially_refunded'
  end;

  update public.orders
  set payment_status = v_new_status,
      updated_at = now()
  where id = v_order.id;

  return jsonb_build_object(
    'refund_id', v_refund.id,
    'order_id', v_order.id,
    'payment_status', v_new_status,
    'processed_refund_total', v_processed_total,
    'remaining_refundable', greatest(v_order.total_amount - v_processed_total, 0)
  );
end;
$function$;

revoke all on function public.process_admin_refund(uuid, text) from public, anon;
grant execute on function public.process_admin_refund(uuid, text) to authenticated;

comment on table public.refunds is
  'Admin-only refund ledger. Only processed, reference-verified records update order payment_status.';
