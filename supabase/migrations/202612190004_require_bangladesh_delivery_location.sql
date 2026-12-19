-- Require complete Bangladesh administrative delivery address at the database boundary.
do $$
declare
  v_definition text;
  v_old text := $old$
  if jsonb_typeof(p_shipping_address) <> 'object'
     or coalesce(trim(p_shipping_address->>'recipient_name'),'') = ''
     or coalesce(trim(p_shipping_address->>'phone'),'') = ''
     or coalesce(trim(p_shipping_address->>'street_address'),'') = '' then
    raise exception 'A complete shipping address is required';
  end if;
$old$;
  v_new text := $new$
  if jsonb_typeof(p_shipping_address) <> 'object'
     or coalesce(trim(p_shipping_address->>'recipient_name'),'') = ''
     or coalesce(trim(p_shipping_address->>'phone'),'') = ''
     or coalesce(trim(p_shipping_address->>'street_address'),'') = ''
     or coalesce(trim(p_shipping_address->>'division'),'') = ''
     or coalesce(trim(p_shipping_address->>'district'),'') = ''
     or coalesce(trim(p_shipping_address->>'upazila'),'') = '' then
    raise exception 'A complete Bangladesh delivery address is required';
  end if;
$new$;
begin
  v_definition := pg_get_functiondef('public.checkout_create_order(uuid,jsonb,jsonb,text,text,text)'::regprocedure);
  if position(v_old in v_definition) = 0 then
    raise exception 'Expected checkout address validation block was not found; no change made';
  end if;
  v_definition := replace(v_definition, v_old, v_new);
  execute v_definition;
end $$;
