-- Keep purchase costs out of the public products/order_items tables.
-- Snapshot the private cost against each new order item for future accurate margin reporting.
create table if not exists public.product_costs (
  product_id uuid primary key references public.products(id) on delete cascade,
  cost_price numeric(12,2) not null check (cost_price >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_item_costs (
  order_item_id uuid primary key references public.order_items(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  unit_cost numeric(12,2) not null check (unit_cost >= 0),
  created_at timestamptz not null default now()
);

alter table public.product_costs enable row level security;
alter table public.order_item_costs enable row level security;

revoke all on public.product_costs from anon, authenticated;
revoke all on public.order_item_costs from anon, authenticated;
grant select, insert, update, delete on public.product_costs to authenticated;
grant select on public.order_item_costs to authenticated;

drop policy if exists product_costs_admin_all on public.product_costs;
create policy product_costs_admin_all on public.product_costs
  for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists order_item_costs_admin_read on public.order_item_costs;
create policy order_item_costs_admin_read on public.order_item_costs
  for select to authenticated
  using ((select private.is_admin()));

create or replace function public.snapshot_order_item_cost()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cost numeric(12,2);
begin
  select pc.cost_price into v_cost
  from public.product_costs pc
  where pc.product_id = new.product_id;

  if v_cost is not null then
    insert into public.order_item_costs(order_item_id, order_id, unit_cost)
    values (new.id, new.order_id, v_cost)
    on conflict (order_item_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists order_items_snapshot_cost on public.order_items;
create trigger order_items_snapshot_cost
  after insert on public.order_items
  for each row execute function public.snapshot_order_item_cost();

comment on table public.product_costs is 'Private admin-only purchase cost per product. Never exposed in storefront product data.';
comment on table public.order_item_costs is 'Private immutable purchase-cost snapshots for order items created after cost tracking is enabled.';

revoke all on function public.snapshot_order_item_cost() from public, anon, authenticated;
