create table public.payment_refund_audit (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('payment','refund')),
  entity_id uuid not null,
  order_id uuid not null references public.orders(id) on delete restrict,
  action text not null check (action in ('INSERT','UPDATE','DELETE')),
  actor_id uuid references auth.users(id) on delete restrict,
  actor_role text,
  old_values jsonb,
  new_values jsonb,
  created_at timestamptz not null default now()
);

create index payment_refund_audit_order_created_idx
  on public.payment_refund_audit(order_id, created_at desc);
create index payment_refund_audit_entity_created_idx
  on public.payment_refund_audit(entity_type, entity_id, created_at desc);

alter table public.payment_refund_audit enable row level security;

create policy payment_refund_audit_admin_read
  on public.payment_refund_audit for select to authenticated
  using ((select private.is_admin()));

revoke insert, update, delete, truncate, references, trigger
  on public.payment_refund_audit from anon, authenticated;
grant select on public.payment_refund_audit to authenticated;

create or replace function private.capture_payment_refund_audit()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_old jsonb;
  v_new jsonb;
  v_entity_id uuid;
  v_order_id uuid;
  v_entity_type text;
begin
  v_entity_type := case when tg_table_name = 'payments' then 'payment' else 'refund' end;

  if tg_op = 'DELETE' then
    v_entity_id := old.id;
    v_order_id := old.order_id;
    if v_entity_type = 'payment' then
      v_old := jsonb_build_object('provider', old.provider, 'provider_transaction_id', old.provider_transaction_id, 'amount', old.amount, 'currency', old.currency, 'status', old.status);
    else
      v_old := jsonb_build_object('payment_id', old.payment_id, 'amount', old.amount, 'currency', old.currency, 'refund_method', old.refund_method, 'provider_reference', old.provider_reference, 'status', old.status, 'failure_reason', old.failure_reason);
    end if;
  else
    v_entity_id := new.id;
    v_order_id := new.order_id;
    if tg_op = 'UPDATE' then
      if v_entity_type = 'payment' then
        v_old := jsonb_build_object('provider', old.provider, 'provider_transaction_id', old.provider_transaction_id, 'amount', old.amount, 'currency', old.currency, 'status', old.status);
      else
        v_old := jsonb_build_object('payment_id', old.payment_id, 'amount', old.amount, 'currency', old.currency, 'refund_method', old.refund_method, 'provider_reference', old.provider_reference, 'status', old.status, 'failure_reason', old.failure_reason);
      end if;
    end if;
    if v_entity_type = 'payment' then
      v_new := jsonb_build_object('provider', new.provider, 'provider_transaction_id', new.provider_transaction_id, 'amount', new.amount, 'currency', new.currency, 'status', new.status);
    else
      v_new := jsonb_build_object('payment_id', new.payment_id, 'amount', new.amount, 'currency', new.currency, 'refund_method', new.refund_method, 'provider_reference', new.provider_reference, 'status', new.status, 'failure_reason', new.failure_reason);
    end if;
  end if;

  insert into public.payment_refund_audit(entity_type, entity_id, order_id, action, actor_id, actor_role, old_values, new_values)
  values (v_entity_type, v_entity_id, v_order_id, tg_op, auth.uid(), nullif(current_setting('request.jwt.claim.role', true), ''), v_old, v_new);

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$function$;

revoke all on function private.capture_payment_refund_audit() from public, anon, authenticated;

create trigger payments_capture_audit
  after insert or update or delete on public.payments
  for each row execute function private.capture_payment_refund_audit();

create trigger refunds_capture_audit
  after insert or update or delete on public.refunds
  for each row execute function private.capture_payment_refund_audit();

drop policy if exists payments_admin_insert on public.payments;
drop policy if exists payments_admin_update on public.payments;
drop policy if exists payments_admin_delete on public.payments;
drop policy if exists refunds_admin_create_pending on public.refunds;
