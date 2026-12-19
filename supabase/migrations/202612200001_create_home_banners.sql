create table if not exists public.home_banners (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text,
  image_url text not null,
  link_url text,
  sort_order integer not null default 0 check (sort_order between 0 and 4),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.home_banners enable row level security;

drop policy if exists "Public can read active home banners" on public.home_banners;
create policy "Public can read active home banners"
on public.home_banners for select
to anon, authenticated
using (is_active = true);

drop policy if exists "Admins can manage home banners" on public.home_banners;
create policy "Admins can manage home banners"
on public.home_banners for all
to authenticated
using (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'))
with check (exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));

create index if not exists home_banners_active_sort_idx
on public.home_banners (is_active, sort_order);
