create or replace function public.track_order_by_phone(
  p_order_number text default null,
  p_phone text default null
)
returns table (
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
as $$
declare
  v_order_number text := upper(trim(coalesce(p_order_number, '')));
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
begin
  if v_order_number = '' and v_phone = '' then
    return;
  end if;

  if v_order_number <> '' and (length(v_order_number) < 8 or length(v_order_number) > 40) then
    return;
  end if;

  if v_phone <> '' and v_phone !~ '^[0-9]{8,15}$' then
    return;
  end if;

  return query
  select o.order_number, o.status, o.payment_status, o.payment_method,
         o.total_amount, o.placed_at, o.updated_at
  from public.orders o
  where (v_order_number = '' or upper(o.order_number) = v_order_number)
    and (v_phone = '' or regexp_replace(coalesce(o.shipping_address->>'phone', ''), '[^0-9]', '', 'g') = v_phone)
  order by o.placed_at desc
  limit case when v_order_number <> '' then 1 else 10 end;
end;
$$;

revoke all on function public.track_order_by_phone(text, text) from public;
grant execute on function public.track_order_by_phone(text, text) to anon, authenticated;
