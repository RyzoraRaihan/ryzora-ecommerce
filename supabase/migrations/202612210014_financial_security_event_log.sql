create table if not exists public.financial_security_events (
 id uuid primary key default gen_random_uuid(),
 event_type text not null check (event_type in ('payment_verification_failed','refund_processing_failed','refund_outcome_update_failed')),
 order_id uuid not null references public.orders(id) on delete restrict,
 refund_id uuid references public.refunds(id) on delete restrict,
 actor_id uuid not null references auth.users(id) on delete restrict,
 error_code text,
 created_at timestamptz not null default now(),
 constraint financial_security_event_reference_check check (
  (event_type='payment_verification_failed' and refund_id is null)
  or (event_type in ('refund_processing_failed','refund_outcome_update_failed') and refund_id is not null)
 )
);
create index if not exists financial_security_events_created_idx on public.financial_security_events(created_at desc);
create index if not exists financial_security_events_actor_created_idx on public.financial_security_events(actor_id,created_at desc);
create index if not exists financial_security_events_order_created_idx on public.financial_security_events(order_id,created_at desc);
alter table public.financial_security_events enable row level security;
drop policy if exists financial_security_events_admin_read on public.financial_security_events;
create policy financial_security_events_admin_read on public.financial_security_events for select to authenticated using ((select private.is_admin()));
revoke all on public.financial_security_events from public,anon,authenticated;
grant select on public.financial_security_events to authenticated;
create or replace function private.record_financial_security_event(p_event_type text,p_order_id uuid,p_refund_id uuid default null,p_error_code text default null)
returns uuid language plpgsql security definer set search_path=''
as $function$
declare v_id uuid;
begin
 if auth.uid() is null or not private.is_admin() then raise exception 'Admin access required' using errcode='42501'; end if;
 if p_event_type not in ('payment_verification_failed','refund_processing_failed','refund_outcome_update_failed') then raise exception 'Unsupported financial security event'; end if;
 if p_order_id is null or (p_event_type='payment_verification_failed' and p_refund_id is not null) or (p_event_type<>'payment_verification_failed' and p_refund_id is null) then raise exception 'Invalid financial security event reference'; end if;
 if p_refund_id is not null and not exists(select 1 from public.refunds r where r.id=p_refund_id and r.order_id=p_order_id) then raise exception 'Refund does not belong to the supplied order'; end if;
 insert into public.financial_security_events(event_type,order_id,refund_id,actor_id,error_code)
 values(p_event_type,p_order_id,p_refund_id,auth.uid(),left(nullif(p_error_code,''),16)) returning id into v_id;
 return v_id;
end;
$function$;
revoke all on function private.record_financial_security_event(text,uuid,uuid,text) from public,anon,authenticated;
grant execute on function private.record_financial_security_event(text,uuid,uuid,text) to authenticated;
create or replace function public.record_financial_security_event(p_event_type text,p_order_id uuid,p_refund_id uuid default null,p_error_code text default null)
returns uuid language sql security invoker set search_path=''
as $function$ select private.record_financial_security_event(p_event_type,p_order_id,p_refund_id,p_error_code); $function$;
revoke all on function public.record_financial_security_event(text,uuid,uuid,text) from public,anon;
grant execute on function public.record_financial_security_event(text,uuid,uuid,text) to authenticated;
