-- Track every order fulfilment status change without rewriting existing order data.
create table if not exists public.order_status_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  from_status text,
  to_status text not null,
  changed_by uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now(),
  source text not null default 'status_update'
);

create index if not exists order_status_history_order_changed_idx
  on public.order_status_history (order_id, changed_at desc);

alter table public.order_status_history enable row level security;

revoke all on public.order_status_history from anon, authenticated;
grant select on public.order_status_history to authenticated;

drop policy if exists order_status_history_admin_read on public.order_status_history;
create policy order_status_history_admin_read
  on public.order_status_history
  for select
  to authenticated
  using ((select private.is_admin()));

create or replace function public.log_order_status_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if old.status is distinct from new.status then
    insert into public.order_status_history
      (order_id, from_status, to_status, changed_by, source)
    values
      (new.id, old.status, new.status, auth.uid(), 'status_update');
  end if;
  return new;
end;
$$;

drop trigger if exists orders_status_history_after_update on public.orders;
create trigger orders_status_history_after_update
  after update of status on public.orders
  for each row
  when (old.status is distinct from new.status)
  execute function public.log_order_status_change();

-- Record the status at migration time as a baseline, not as a claimed historical change.
insert into public.order_status_history (order_id, from_status, to_status, changed_by, source, changed_at)
select o.id, null, o.status, null, 'migration_baseline', now()
from public.orders o
where not exists (
  select 1 from public.order_status_history h where h.order_id = o.id
);

comment on table public.order_status_history is
  'Admin-only audit trail for order fulfilment status changes. migration_baseline rows mark the starting point; earlier changes are not reconstructed.';
