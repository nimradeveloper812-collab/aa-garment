begin;
create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 80),
  slug text unique not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  sort_order integer not null default 0
);
create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) between 1 and 180),
  description text not null default '',
  price numeric(12,2) not null check(price > 0 and price <> 'NaN'),
  sale_price numeric(12,2) check(sale_price > 0 and sale_price <= price),
  category_id uuid not null references public.categories,
  images text[] not null default '{}',
  sizes text[] not null check(cardinality(sizes)>0 and array_position(sizes,null) is null and not (''=any(sizes))),
  in_stock boolean not null default true,
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);
create index products_new on public.products(created_at desc) where is_active;
create index products_category on public.products(category_id,created_at desc);
create table public.site_settings (
  id smallint primary key default 1 check(id=1),
  jazzcash_number text, jazzcash_title text, easypaisa_number text, easypaisa_title text,
  bank_name text, iban text, bank_title text,
  whatsapp_number text, whatsapp_default_message text,
  instagram_url text, tiktok_url text, email text,
  delivery_fee numeric(12,2) check(delivery_fee >= 0 and delivery_fee <> 'NaN'),
  free_delivery_above numeric(12,2) check(free_delivery_above >= 0 and free_delivery_above <> 'NaN'),
  about_text text, pickup_address text, shipper_name text, shipper_phone text,
  default_parcel_weight numeric(7,3) check(default_parcel_weight>0 and default_parcel_weight <> 'NaN')
);
insert into public.site_settings default values;
insert into public.categories(name,slug,sort_order) values
('PJs','pjs',1),('Lingerie','lingerie',2),('Winter Nightwear','winter-nightwear',3),
('Bridal Sets','bridal-sets',4),('Bras','bras',5),('Bottoms','bottoms',6),
('Underwear','underwear',7),('Tops','tops',8),('Shapewear','shapewear',9),('Stockings','stockings',10);

create sequence public.order_number_seq;
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_name text not null, phone text not null check(phone ~ '^03[0-9]{9}$'),
  city text not null, address text not null, notes text,
  subtotal numeric(18,2) not null check(subtotal>0),
  delivery_fee numeric(12,2) not null check(delivery_fee>=0),
  total numeric(18,2) not null check(total=subtotal+delivery_fee),
  payment_method text not null check(payment_method in ('cod','jazzcash','easypaisa','bank')),
  payment_status text not null check(payment_status in ('cod','awaiting_verification','verified','rejected')),
  transaction_id text, screenshot_path text unique,
  order_status text not null default 'new' check(order_status in ('new','confirmed','shipped','delivered','cancelled','returned')),
  courier_name text, tracking_number text, courier_booking_id text, courier_status text,
  slip_url text, courier_last_update timestamptz, courier_error text, admin_note text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check ((payment_method='cod' and payment_status='cod' and transaction_id is null and screenshot_path is null)
    or (payment_method<>'cod' and payment_status<>'cod' and transaction_id is not null and screenshot_path is not null)),
  check (order_status not in ('shipped','delivered') or payment_status in ('cod','verified'))
);
alter sequence public.order_number_seq owned by public.orders.order_number;
create unique index orders_transaction_unique on public.orders(lower(trim(transaction_id))) where transaction_id is not null;
create index orders_phone on public.orders(phone,created_at desc);
create index orders_date on public.orders(created_at desc);
create index orders_state on public.orders(order_status,created_at desc);
create index orders_payment on public.orders(payment_status,payment_method,created_at desc);
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders on delete cascade,
  product_id uuid references public.products on delete set null,
  product_name text not null, size text not null, qty integer not null check(qty between 1 and 99),
  unit_price numeric(12,2) not null check(unit_price>0),
  unique(order_id,product_id,size)
);
create index items_product on public.order_items(product_id);
create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check(length(trim(name)) between 2 and 100),
  phone text not null check(phone ~ '^03[0-9]{9}$'),
  email text check(length(email)<=254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  message text not null check(length(trim(message)) between 3 and 2000),
  status text not null default 'new' check(status in ('new','replied')),
  created_at timestamptz not null default now()
);
create index inquiries_status on public.inquiries(status,created_at desc);
create function public.aa_touch() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now(); return new; end $$;
revoke all on function public.aa_touch() from public,anon,authenticated;
create trigger aa_timestamp before update on public.orders for each row execute function public.aa_touch();

-- Lock down tables before committing even if the next migration is delayed.
do $$
declare t text;
begin
  foreach t in array array['admin_users','categories','products','site_settings','orders','order_items','inquiries'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role',t);
  end loop;
end $$;
revoke all on sequence public.order_number_seq from public,anon,authenticated;
grant usage on sequence public.order_number_seq to service_role;
commit;

