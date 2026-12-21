create table if not exists public.financial_security_notifications (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null unique references public.financial_security_events(id) on delete cascade,
  event_type text not null check (event_type in ('payment_verification_failed','refund_processing_failed','refund_outcome_update_failed')),
  order_id uuid not null references public.orders(id) on delete restrict,
  refund_id uuid references public.refunds(id) on delete restrict,
  severity text not null check (severity in ('high','medium')),
  title text not null,
  summary text not null,
  created_at timestamptz not null default now()
);
create index if not exists financial_security_notifications_created_idx
  on public.financial_security_notifications(created_at desc);
alter table public.financial_security_notifications enable row level security;
revoke all on public.financial_security_notifications from public, anon, authenticated;
grant select on public.financial_security_notifications to authenticated;
drop policy if exists financial_security_notifications_admin_read on public.financial_security_notifications;
create policy financial_security_notifications_admin_read
  on public.financial_security_notifications for select to authenticated
  using ((select private.is_admin()));

create or replace function private.enqueue_financial_security_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_title text;
  v_summary text;
  v_severity text;
begin
  case new.event_type
    when 'payment_verification_failed' then
      v_title := 'Payment verification failed';
      v_summary := 'A payment verification operation was rejected by the database. Review the related order and payment ledger.';
      v_severity := 'high';
    when 'refund_processing_failed' then
      v_title := 'Refund processing failed';
      v_summary := 'A refund processing operation was rejected by the database. Confirm the provider outcome before retrying.';
      v_severity := 'high';
    when 'refund_outcome_update_failed' then
      v_title := 'Refund outcome update failed';
      v_summary := 'A refund outcome update was rejected by the database. Review the refund record and audit history.';
      v_severity := 'medium';
    else
      return new;
  end case;

  insert into public.financial_security_notifications(
    event_id, event_type, order_id, refund_id, severity, title, summary
  ) values (
    new.id, new.event_type, new.order_id, new.refund_id, v_severity, v_title, v_summary
  ) on conflict (event_id) do nothing;

  return new;
end;
$function$;
revoke all on function private.enqueue_financial_security_notification() from public, anon, authenticated;
drop trigger if exists financial_security_event_notification on public.financial_security_events;
create trigger financial_security_event_notification
  after insert on public.financial_security_events
  for each row execute function private.enqueue_financial_security_notification();
