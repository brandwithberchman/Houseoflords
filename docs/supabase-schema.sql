-- Run in the Supabase SQL Editor. Safe to rerun when applying schema updates.

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id text primary key,
  name text not null,
  colour text not null check (colour in ('Black', 'White')),
  category text not null check (category in ('men', 'women')),
  price integer not null check (price > 0),
  image text not null,
  badge text not null default 'THE FIRST DROP',
  sizes text[] not null default array['S', 'M', 'L', 'XL']::text[],
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  path text not null unique,
  caption text not null check (length(trim(caption)) between 1 and 100),
  media_type text not null check (media_type in ('image', 'video')),
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer jsonb not null,
  items jsonb not null,
  total integer not null check (total > 0),
  status text not null default 'new' check (status in ('new', 'contacted', 'confirmed', 'fulfilled', 'cancelled'))
);

create table if not exists public.store_settings (
  id text primary key check (id = 'store'),
  business_name text not null,
  location text not null,
  whatsapp_number text not null,
  contact_email text not null default '',
  instagram_url text not null default '',
  delivery_note text not null default 'Delivery fees are confirmed with you based on your location before payment.'
);

create or replace function public.is_store_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_store_admin() from public;
grant execute on function public.is_store_admin() to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'gallery-media',
  'gallery-media',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can read product images" on storage.objects;
create policy "Public can read product images"
  on storage.objects for select to public
  using (bucket_id = 'product-images');

drop policy if exists "Public can read gallery media" on storage.objects;
create policy "Public can read gallery media"
  on storage.objects for select to public
  using (bucket_id = 'gallery-media');

drop policy if exists "Admins can upload product images" on storage.objects;
create policy "Admins can upload product images"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_store_admin());

drop policy if exists "Admins can upload gallery media" on storage.objects;
create policy "Admins can upload gallery media"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'gallery-media' and public.is_store_admin());

drop policy if exists "Admins can delete gallery media" on storage.objects;
create policy "Admins can delete gallery media"
  on storage.objects for delete to authenticated
  using (bucket_id = 'gallery-media' and public.is_store_admin());

alter table public.store_settings enable row level security;

drop policy if exists "Public can read store settings" on public.store_settings;
create policy "Public can read store settings"
  on public.store_settings for select to anon, authenticated
  using (true);

drop policy if exists "Admins can manage store settings" on public.store_settings;
create policy "Admins can manage store settings"
  on public.store_settings for all to authenticated
  using (public.is_store_admin())
  with check (public.is_store_admin());

alter table public.admin_users enable row level security;
alter table public.products enable row level security;
alter table public.gallery_items enable row level security;
alter table public.orders enable row level security;

drop policy if exists "Admins can read their own admin record" on public.admin_users;
create policy "Admins can read their own admin record"
  on public.admin_users for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Public can read active products" on public.products;
create policy "Public can read active products"
  on public.products for select to anon, authenticated
  using (active or public.is_store_admin());

drop policy if exists "Admins can manage products" on public.products;
create policy "Admins can manage products"
  on public.products for all to authenticated
  using (public.is_store_admin())
  with check (public.is_store_admin());

drop policy if exists "Public can read gallery items" on public.gallery_items;
create policy "Public can read gallery items"
  on public.gallery_items for select to anon, authenticated
  using (true);

drop policy if exists "Admins can manage gallery items" on public.gallery_items;
create policy "Admins can manage gallery items"
  on public.gallery_items for all to authenticated
  using (public.is_store_admin())
  with check (public.is_store_admin());

drop policy if exists "Admins can read and update orders" on public.orders;
create policy "Admins can read and update orders"
  on public.orders for all to authenticated
  using (public.is_store_admin())
  with check (public.is_store_admin());

create or replace function public.create_checkout_order(p_customer jsonb, p_items jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item jsonb;
  v_product public.products%rowtype;
  v_product_id text;
  v_size text;
  v_quantity integer;
  v_total bigint := 0;
  v_items jsonb := '[]'::jsonb;
  v_order_id uuid;
begin
  if jsonb_typeof(p_customer) is distinct from 'object' then
    raise exception 'Customer details are invalid.';
  end if;
  if length(trim(coalesce(p_customer ->> 'name', ''))) not between 1 and 120
    or length(trim(coalesce(p_customer ->> 'phone', ''))) not between 5 and 40
    or length(trim(coalesce(p_customer ->> 'location', ''))) not between 1 and 160 then
    raise exception 'Customer details are invalid.';
  end if;

  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Order items are invalid.';
  end if;
  if jsonb_array_length(p_items) not between 1 and 25 then
    raise exception 'Order items are invalid.';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    if jsonb_typeof(v_item) is distinct from 'object' then
      raise exception 'An order item is invalid.';
    end if;
    v_product_id := v_item ->> 'id';
    v_size := v_item ->> 'size';
    if coalesce(v_item ->> 'quantity', '') !~ '^[1-9][0-9]*$' then
      raise exception 'An order item is invalid.';
    end if;
    v_quantity := (v_item ->> 'quantity')::integer;
    if v_quantity > 20 then
      raise exception 'An order item quantity is too large.';
    end if;

    select * into v_product
    from public.products
    where id = v_product_id and active;

    if not found or v_size is null or not (v_size = any(v_product.sizes)) then
      raise exception 'A product or size is no longer available.';
    end if;

    v_total := v_total + v_product.price::bigint * v_quantity;
    if v_total > 100000000 then
      raise exception 'Order total is too large.';
    end if;

    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'id', v_product.id,
      'name', v_product.name,
      'colour', v_product.colour,
      'size', v_size,
      'quantity', v_quantity,
      'price', v_product.price
    ));
  end loop;

  insert into public.orders (customer, items, total, status)
  values (p_customer, v_items, v_total::integer, 'new')
  returning id into v_order_id;
  return v_order_id;
end;
$$;

revoke all on function public.create_checkout_order(jsonb, jsonb) from public;
grant execute on function public.create_checkout_order(jsonb, jsonb) to anon, authenticated;

revoke all on public.admin_users, public.products, public.gallery_items, public.orders from anon, authenticated;
revoke all on public.store_settings from anon, authenticated;
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant select on public.gallery_items to anon, authenticated;
grant insert, update, delete on public.gallery_items to authenticated;
grant select, update(status), delete on public.orders to authenticated;
grant select on public.admin_users to authenticated;
grant select on public.store_settings to anon, authenticated;
grant insert, update on public.store_settings to authenticated;

insert into public.products (id, name, colour, category, price, image, badge, sizes)
values
  ('house-tank-black', 'House Tank', 'Black', 'men', 16000, 'assets/product-1.jpg', 'THE FIRST DROP', array['S', 'M', 'L', 'XL']),
  ('house-tank-white', 'House Tank', 'White', 'women', 16000, 'assets/product-2.jpg', 'THE FIRST DROP', array['S', 'M', 'L', 'XL']),
  ('crown-tank-black', 'Crown Tank', 'Black', 'women', 16000, 'assets/product-1.jpg', 'COMMUNITY FAVOURITE', array['S', 'M', 'L', 'XL']),
  ('crown-tank-white', 'Crown Tank', 'White', 'men', 16000, 'assets/product-2.jpg', 'COMMUNITY FAVOURITE', array['S', 'M', 'L', 'XL'])
on conflict (id) do nothing;

insert into public.store_settings (id, business_name, location, whatsapp_number, contact_email, instagram_url, delivery_note)
values (
  'store',
  'House of Lords',
  'Lagos, Nigeria',
  '2349135639950',
  '',
  'https://www.instagram.com/houseoflords.ng/',
  'Delivery fees are confirmed with you based on your location before payment.'
)
on conflict (id) do nothing;

-- After creating an admin account in Authentication > Users, add its UUID here:
-- insert into public.admin_users (user_id) values ('YOUR_AUTH_USER_UUID') on conflict do nothing;
