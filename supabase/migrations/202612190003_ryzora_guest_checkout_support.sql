alter table public.orders alter column user_id drop not null;

create or replace function public.checkout_create_order(
  p_user_id uuid,
  p_items jsonb,
  p_shipping_address jsonb,
  p_customer_note text default null,
  p_payment_method text default 'cod',
  p_coupon_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order_id uuid;
  v_order_number text;
  v_subtotal numeric(12,2) := 0;
  v_discount numeric(12,2) := 0;
  v_total numeric(12,2) := 0;
  v_item record;
  v_product record;
  v_line_total numeric(12,2);
  v_count integer := 0;
  v_coupon public.coupons%rowtype;
  v_coupon_code text := nullif(upper(trim(coalesce(p_coupon_code,''))), '');
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then
    raise exception 'At least one cart item is required';
  end if;
  if jsonb_typeof(p_shipping_address) <> 'object'
     or coalesce(trim(p_shipping_address->>'recipient_name'),'') = ''
     or coalesce(trim(p_shipping_address->>'phone'),'') = ''
     or coalesce(trim(p_shipping_address->>'street_address'),'') = '' then
    raise exception 'A complete shipping address is required';
  end if;
  if lower(coalesce(p_payment_method,'')) <> 'cod' then
    raise exception 'Currently only Cash on Delivery is enabled';
  end if;

  for v_item in
    select x.product_id, sum(x.quantity)::integer as quantity
    from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
    group by x.product_id order by x.product_id
  loop
    if v_item.product_id is null or v_item.quantity is null or v_item.quantity < 1 or v_item.quantity > 100 then
      raise exception 'Invalid product or quantity';
    end if;
    select id, name, sku, price, stock_quantity, is_active into v_product
    from public.products where id = v_item.product_id for update;
    if not found or v_product.is_active is not true then raise exception 'A selected product is unavailable'; end if;
    if v_product.stock_quantity < v_item.quantity then raise exception 'Insufficient stock for product: %', v_product.name; end if;
    v_line_total := round(v_product.price * v_item.quantity, 2);
    v_subtotal := v_subtotal + v_line_total;
    v_count := v_count + 1;
  end loop;
  if v_count = 0 then raise exception 'No valid cart items'; end if;

  if v_coupon_code is not null then
    select * into v_coupon from public.coupons where code = v_coupon_code for update;
    if not found then raise exception 'Coupon code is invalid'; end if;
    if v_coupon.is_active is not true then raise exception 'This coupon is inactive'; end if;
    if v_coupon.starts_at is not null and v_coupon.starts_at > now() then raise exception 'This coupon is not active yet'; end if;
    if v_coupon.expires_at is not null and v_coupon.expires_at <= now() then raise exception 'This coupon has expired'; end if;
    if v_coupon.usage_limit is not null and v_coupon.used_count >= v_coupon.usage_limit then raise exception 'This coupon usage limit has been reached'; end if;
    if v_subtotal < v_coupon.minimum_order_amount then raise exception 'Minimum order amount for this coupon is not reached'; end if;
    if v_coupon.discount_type = 'percentage' then
      v_discount := round(v_subtotal * v_coupon.discount_value / 100, 2);
    else
      v_discount := round(v_coupon.discount_value, 2);
    end if;
    if v_coupon.maximum_discount is not null then v_discount := least(v_discount, v_coupon.maximum_discount); end if;
    v_discount := least(v_subtotal, greatest(0, v_discount));
  end if;

  v_total := greatest(0, v_subtotal - v_discount);
  v_order_number := 'RZ-' || to_char(clock_timestamp(), 'YYMMDDHH24MISS') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
  insert into public.orders (
    order_number,user_id,status,payment_status,payment_method,subtotal,discount_amount,
    delivery_fee,total_amount,currency,shipping_address,customer_note,coupon_code
  ) values (
    v_order_number,p_user_id,'pending','unpaid','COD',v_subtotal,v_discount,
    0,v_total,'BDT',p_shipping_address,nullif(p_customer_note,''),v_coupon_code
  ) returning id into v_order_id;

  for v_item in
    select x.product_id, sum(x.quantity)::integer as quantity
    from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
    group by x.product_id order by x.product_id
  loop
    select id,name,sku,price into v_product from public.products where id=v_item.product_id;
    v_line_total := round(v_product.price * v_item.quantity, 2);
    insert into public.order_items(order_id,product_id,product_name,sku,unit_price,quantity,line_total)
    values(v_order_id,v_product.id,v_product.name,v_product.sku,v_product.price,v_item.quantity,v_line_total);
    update public.products set stock_quantity=stock_quantity-v_item.quantity,updated_at=now()
    where id=v_item.product_id;
  end loop;

  if p_user_id is not null then
    delete from public.cart_items ci using public.carts c
    where ci.cart_id=c.id and c.user_id=p_user_id;
  end if;
  if v_coupon_code is not null then
    update public.coupons set used_count=used_count+1,updated_at=now() where id=v_coupon.id;
  end if;

  return jsonb_build_object(
    'order_id',v_order_id,'order_number',v_order_number,'subtotal',v_subtotal,
    'discount_amount',v_discount,'coupon_code',v_coupon_code,
    'delivery_fee',0,'total_amount',v_total,'currency','BDT',
    'payment_method','COD','status','pending'
  );
end;
$function$;

revoke all on function public.checkout_create_order(uuid,jsonb,jsonb,text,text,text) from public, anon, authenticated;
grant execute on function public.checkout_create_order(uuid,jsonb,jsonb,text,text,text) to service_role;
