alter table public.refunds
  add column if not exists failure_reason text,
  add column if not exists failed_by uuid references auth.users(id) on delete restrict,
  add column if not exists failed_at timestamptz;

alter table public.refunds drop constraint if exists refunds_status_check;
alter table public.refunds add constraint refunds_status_check
  check (status = any (array['pending','processed','failed','cancelled']));

alter table public.refunds drop constraint if exists refunds_processed_fields_check;
alter table public.refunds add constraint refunds_state_fields_check check (
  (status = 'pending' and verified_by is null and processed_at is null and failed_by is null and failed_at is null)
  or
  (status = 'processed' and verified_by is not null and processed_at is not null
    and provider_reference is not null and length(trim(provider_reference)) >= 4
    and failed_by is null and failed_at is null)
  or
  (status = 'failed' and failed_by is not null and failed_at is not null
    and failure_reason is not null and length(trim(failure_reason)) between 3 and 1000
    and verified_by is null and processed_at is null)
  or
  (status = 'cancelled' and verified_by is null and processed_at is null and failed_by is null and failed_at is null)
);

alter table public.refunds add constraint refunds_failure_reason_check
  check (failure_reason is null or length(failure_reason) <= 1000);

create or replace function private.set_admin_refund_outcome(
  p_refund_id uuid, p_outcome text, p_reason text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_refund public.refunds%rowtype;
begin
  if auth.uid() is null or not private.is_admin() then raise exception 'Admin access required' using errcode = '42501'; end if;
  if p_outcome not in ('failed','cancelled') then raise exception 'Unsupported refund outcome'; end if;
  if p_outcome = 'failed' and (p_reason is null or length(trim(p_reason)) < 3 or length(trim(p_reason)) > 1000) then
    raise exception 'A failure reason between 3 and 1000 characters is required';
  end if;
  select * into v_refund from public.refunds where id = p_refund_id for update;
  if not found then raise exception 'Refund record not found'; end if;
  if v_refund.status <> 'pending' then raise exception 'Only pending refunds can be failed or cancelled'; end if;
  if p_outcome = 'failed' then
    update public.refunds set status='failed', failure_reason=trim(p_reason), failed_by=auth.uid(), failed_at=now() where id=p_refund_id;
  else
    update public.refunds set status='cancelled' where id=p_refund_id;
  end if;
  return jsonb_build_object('refund_id',p_refund_id,'status',p_outcome);
end; $$;
revoke all on function private.set_admin_refund_outcome(uuid,text,text) from public, anon, authenticated;
grant execute on function private.set_admin_refund_outcome(uuid,text,text) to authenticated;
create or replace function public.set_admin_refund_outcome(p_refund_id uuid,p_outcome text,p_reason text default null)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.set_admin_refund_outcome(p_refund_id,p_outcome,p_reason);
$$;
revoke all on function public.set_admin_refund_outcome(uuid,text,text) from public, anon;
grant execute on function public.set_admin_refund_outcome(uuid,text,text) to authenticated;
