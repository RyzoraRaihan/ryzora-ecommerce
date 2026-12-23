create table if not exists public.financial_security_event_reviews (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.financial_security_events(id) on delete cascade,
  status text not null check (status in ('reviewed','ignored')),
  review_note text not null check (char_length(btrim(review_note)) between 3 and 2000),
  reviewed_by uuid not null references auth.users(id) on delete restrict,
  reviewed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(event_id)
 );
alter table public.financial_security_event_reviews enable row level security;
revoke all on public.financial_security_event_reviews from anon, authenticated;
grant select, insert, update on public.financial_security_event_reviews to authenticated;
create policy financial_security_event_reviews_admin_read on public.financial_security_event_reviews for select to authenticated using (private.is_admin());
create policy financial_security_event_reviews_admin_insert on public.financial_security_event_reviews for insert to authenticated with check (private.is_admin() and reviewed_by = (select auth.uid()));
create policy financial_security_event_reviews_admin_update on public.financial_security_event_reviews for update to authenticated using (private.is_admin()) with check (private.is_admin() and reviewed_by = (select auth.uid()));