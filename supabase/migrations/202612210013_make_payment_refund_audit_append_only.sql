-- Make the financial audit ledger append-only, including privileged write paths.
create or replace function private.reject_payment_refund_audit_mutation()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  raise exception 'Payment and refund audit records are append-only'
    using errcode = '55000';
end;
$function$;

revoke all on function private.reject_payment_refund_audit_mutation() from public, anon, authenticated;

drop trigger if exists payment_refund_audit_prevent_mutation on public.payment_refund_audit;
create trigger payment_refund_audit_prevent_mutation
  before update or delete on public.payment_refund_audit
  for each row execute function private.reject_payment_refund_audit_mutation();
