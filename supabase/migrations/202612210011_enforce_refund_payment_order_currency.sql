-- A linked refund must reference a payment belonging to the same order
-- and using the same currency. Unlinked order-level refunds remain supported.
alter table public.payments
  add constraint payments_id_order_currency_unique
  unique (id, order_id, currency);

alter table public.refunds
  add constraint refunds_payment_order_currency_fkey
  foreign key (payment_id, order_id, currency)
  references public.payments (id, order_id, currency)
  on delete restrict
  not valid;

alter table public.refunds
  validate constraint refunds_payment_order_currency_fkey;
