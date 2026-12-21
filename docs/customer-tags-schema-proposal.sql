-- RYZORA: Customer tags schema proposal
-- REVIEW ONLY. Do not execute until the project owner approves.
-- Adds editable admin labels without changing profiles, orders or automatic VIP calculations.

create table if not exists public.customer_tags (
  id uuid primary key default gen_random_uuid(),
  customer_user_id uuid references auth.users(id) on delete cascade,
  customer_phone text,
  tag text not null check (tag in ('VIP', 'PRIORITY', 'FOLLOW_UP', 'WHOLESALE')),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint customer_tags_customer_identity_check
    check (
      (customer_user_id is not null and customer_phone is null)
      or
      (customer_user_id is null and customer_phone is not null and char_length(btrim(customer_phone)) between 6 and 40)
    )
);

create unique index if not exists customer_tags_user_tag_unique
  on public.customer_tags (customer_user_id, tag)
  where customer_user_id is not null;

create unique index if not exists customer_tags_phone_tag_unique
  on public.customer_tags (customer_phone, tag)
  where customer_phone is not null;

create index if not exists customer_tags_user_idx
  on public.customer_tags (customer_user_id)
  where customer_user_id is not null;

create index if not exists customer_tags_phone_idx
  on public.customer_tags (customer_phone)
  where customer_phone is not null;

alter table public.customer_tags enable row level security;

create policy "Admins can read customer tags"
  on public.customer_tags for select to authenticated
  using (
    exists (
      select 1 from public.user_roles ur
      where ur.user_id = (select auth.uid()) and ur.role = 'admin'
    )
  );

create policy "Admins can create customer tags"
  on public.customer_tags for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.user_roles ur
      where ur.user_id = (select auth.uid()) and ur.role = 'admin'
    )
  );

create policy "Admins can delete customer tags"
  on public.customer_tags for delete to authenticated
  using (
    exists (
      select 1 from public.user_roles ur
      where ur.user_id = (select auth.uid()) and ur.role = 'admin'
    )
  );

grant select, insert, delete on public.customer_tags to authenticated;
