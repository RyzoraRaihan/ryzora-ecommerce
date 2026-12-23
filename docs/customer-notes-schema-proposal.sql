-- RYZORA: Customer Notes schema proposal
-- REVIEW ONLY. Do not execute until the project owner approves the migration.
-- Existing profiles, orders, and order_items remain unchanged.

create table if not exists public.customer_notes (
  id uuid primary key default gen_random_uuid(),
  customer_user_id uuid references auth.users(id) on delete cascade,
  customer_phone text,
  note text not null check (char_length(btrim(note)) between 1 and 2000),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customer_notes_customer_identity_check
    check (
      (customer_user_id is not null and customer_phone is null)
      or
      (customer_user_id is null and customer_phone is not null and char_length(btrim(customer_phone)) between 6 and 40)
    )
);

create index if not exists customer_notes_user_created_idx
  on public.customer_notes (customer_user_id, created_at desc)
  where customer_user_id is not null;

create index if not exists customer_notes_phone_created_idx
  on public.customer_notes (customer_phone, created_at desc)
  where customer_phone is not null;

-- Reuse the existing timestamp-maintenance function used by store tables.
create trigger customer_notes_set_updated_at
  before update on public.customer_notes
  for each row execute function private.set_updated_at();

alter table public.customer_notes enable row level security;

-- Only authenticated users with the existing admin role can access notes.
create policy "Admins can read customer notes"
  on public.customer_notes for select to authenticated
  using (
    exists (
      select 1 from public.user_roles ur
      where ur.user_id = (select auth.uid()) and ur.role = 'admin'
    )
  );

create policy "Admins can create customer notes"
  on public.customer_notes for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.user_roles ur
      where ur.user_id = (select auth.uid()) and ur.role = 'admin'
    )
  );

create policy "Admins can update customer notes"
  on public.customer_notes for update to authenticated
  using (
    exists (
      select 1 from public.user_roles ur
      where ur.user_id = (select auth.uid()) and ur.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.user_roles ur
      where ur.user_id = (select auth.uid()) and ur.role = 'admin'
    )
  );

create policy "Admins can delete customer notes"
  on public.customer_notes for delete to authenticated
  using (
    exists (
      select 1 from public.user_roles ur
      where ur.user_id = (select auth.uid()) and ur.role = 'admin'
    )
  );

grant select, insert, update, delete on public.customer_notes to authenticated;
