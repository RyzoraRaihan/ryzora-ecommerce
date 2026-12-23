create or replace function private.track_order_by_phone_internal(
  p_order_number text,
  p_phone text
)
returns table(
  order_number text,
  status text,
  payment_status text,
  payment_method text,
  total_amount numeric,
  placed_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order_number text := upper(trim(coalesce(p_order_number, '')));
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
begin
  if v_order_number = '' or v_phone = '' then
    return;
  end if;

  if length(v_order_number) < 8 or length(v_order_number) > 40 then
    return;
  end if;

  if v_phone !~ '^[0-9]{8,15}$' then
    return;
  end if;

  return query
  select
    o.order_number,
    o.status,
    o.payment_status,
    o.payment_method,
    o.total_amount,
    o.placed_at,
    o.updated_at
  from public.orders o
  where upper(o.order_number) = v_order_number
    and regexp_replace(coalesce(o.shipping_address->>'phone', ''), '[^0-9]', '', 'g') = v_phone
  limit 1;
end;
$function$;

revoke all on function private.track_order_by_phone_internal(text, text) from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.track_order_by_phone_internal(text, text) to anon, authenticated;

create or replace function public.track_order_by_phone(
  p_order_number text default null,
  p_phone text default null
)
returns table(
  order_number text,
  status text,
  payment_status text,
  payment_method text,
  total_amount numeric,
  placed_at timestamptz,
  updated_at timestamptz
)
language sql
security invoker
set search_path = ''
as $function$
  select *
  from private.track_order_by_phone_internal(p_order_number, p_phone);
$function$;

revoke all on function public.track_order_by_phone(text, text) from public;
grant execute on function public.track_order_by_phone(text, text) to anon, authenticated, service_role;

comment on function public.track_order_by_phone(text, text) is
'Public guest order-tracking RPC. Requires both order number and checkout phone; delegates the narrowly scoped lookup to a SECURITY DEFINER function in the non-exposed private schema.';