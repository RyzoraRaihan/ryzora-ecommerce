-- Require a usable provider transaction reference before a manual gateway
-- payment can be stored as successful. The verification RPC also validates
-- this; the constraint protects against alternate write paths.
alter table public.payments
  add constraint payments_successful_manual_reference_check
  check (
    status <> 'successful'
    or lower(coalesce(provider, '')) not in ('bkash', 'nagad', 'rocket')
    or (
      provider_transaction_id is not null
      and length(trim(provider_transaction_id)) >= 4
    )
  ) not valid;

alter table public.payments
  validate constraint payments_successful_manual_reference_check;
