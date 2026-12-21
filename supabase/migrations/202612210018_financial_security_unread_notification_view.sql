create or replace view public.financial_security_unread_notifications
with (security_invoker = true)
as
select n.id, n.event_id, n.event_type, n.order_id, n.refund_id, n.severity, n.title, n.summary, n.created_at
from public.financial_security_notifications n
where not exists (
  select 1
  from public.financial_security_event_acknowledgements a
  where a.event_id = n.event_id
);
revoke all on public.financial_security_unread_notifications from public, anon, authenticated;
grant select on public.financial_security_unread_notifications to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'financial_security_notifications'
  ) then
    alter publication supabase_realtime add table public.financial_security_notifications;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'financial_security_event_acknowledgements'
  ) then
    alter publication supabase_realtime add table public.financial_security_event_acknowledgements;
  end if;
end $$;