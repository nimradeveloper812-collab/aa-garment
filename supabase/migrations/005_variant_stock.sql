-- Upgrade an existing 001–004 shop once. Existing manual stock flags are preserved.
begin;
alter table public.products
 add column variant_stock jsonb,
 add column stock_version bigint not null default 0,
 add column stock_session uuid;
alter table public.order_items add column stock_session uuid;

-- A null map means manual stock. Otherwise each offered option must have one count.
create function public.aa_sync_stock() returns trigger language plpgsql set search_path='' as $$
begin
 if new.variant_stock is null then
   new.stock_session:=null;
 else
   if jsonb_typeof(new.variant_stock)<>'object' then raise exception 'Invalid stock map.'; end if;
   if not (new.variant_stock ?& new.sizes)
      or (select count(*) from jsonb_object_keys(new.variant_stock))<>cardinality(new.sizes)
      or (new.variant_stock - new.sizes) <> '{}'::jsonb then
     raise exception 'Enter stock for each size and colour.';
   end if;
   if exists(select from jsonb_each(new.variant_stock) q
             where case when jsonb_typeof(q.value)='number' then
               q.value::text !~ '^[0-9]+$' or q.value::numeric>2147483647
             else true end) then
     raise exception 'Enter whole stock quantities of zero or more.';
   end if;
   new.in_stock:=exists(select from jsonb_each_text(new.variant_stock) q where q.value::integer>0);
   -- Do not return units from old orders to a newly enabled stock record.
   new.stock_session:=case when tg_op='UPDATE' and old.stock_session is not null
                          then old.stock_session else gen_random_uuid() end;
 end if;
 if tg_op='INSERT' then
   new.stock_version:=0;
 else
   new.stock_version:=old.stock_version+1;
 end if;
 return new;
end $$;
revoke all on function public.aa_sync_stock() from public,anon,authenticated;
create trigger aa_sync_stock before insert or update on public.products
for each row execute function public.aa_sync_stock();

-- Keep the original checkout checks, grants and receipt format from 004.
create or replace function public.place_order(customer jsonb, items jsonb, payment_method text,
 transaction_id text default null, screenshot_path text default null)
returns text language plpgsql security definer set search_path='' as $$
declare
 v_name text:=trim(customer->>'name');
 v_phone text:=public.aa_mobile(customer->>'phone');
 v_city text:=trim(customer->>'city');
 v_address text:=trim(customer->>'address');
 v_notes text:=nullif(trim(customer->>'notes'),'');
 v_method text:=$3;
 v_tx text:=nullif(trim($4),'');
 v_path text:=$5;
 cfg public.site_settings%rowtype;
 p public.products%rowtype;
 line jsonb;
 snapshot jsonb:='[]';
 v_size text;
 units integer;
 amount numeric:=0;
 fee numeric;
 oid uuid;
 receipt text;
 problem text;
begin
 if jsonb_typeof(customer) is distinct from 'object' or octet_length(customer::text)>12000 then
   raise exception 'Please check your contact details.';
 end if;
 if customer - array['name','phone','city','address','notes'] <> '{}'::jsonb
    or jsonb_typeof(customer->'name') is distinct from 'string'
    or jsonb_typeof(customer->'phone') is distinct from 'string'
    or jsonb_typeof(customer->'city') is distinct from 'string'
    or jsonb_typeof(customer->'address') is distinct from 'string'
    or jsonb_typeof(customer->'notes') not in ('null','string')
    or length(v_name) not between 2 and 100 or v_name !~ '[^[:space:]]'
    or length(v_city) not between 2 and 100 or v_city !~ '[^[:space:]]'
    or length(v_address) not between 5 and 500 or v_address !~ '[^[:space:]]'
    or length(v_notes)>1000 then
   raise exception 'Enter your name, city and complete address. Keep notes under 1001 characters.';
 end if;
 if length(customer->>'phone')>24 or v_phone !~ '^03[0-9]{9}$' then
   raise exception 'Enter a Pakistani mobile number such as 03XXXXXXXXX.';
 end if;
 if jsonb_typeof(items) is distinct from 'array' then raise exception 'Invalid cart.'; end if;
 if jsonb_array_length(items) not between 1 and 40 or octet_length(items::text)>24000 then
   raise exception 'Cart must have 1 to 40 lines.';
 end if;
 if v_method is null or v_method not in ('cod','jazzcash','easypaisa','bank') then
   raise exception 'Choose a payment method.';
 end if;
 perform pg_advisory_xact_lock(12701,hashtext(v_phone));
 if (select count(*) from public.orders o where o.phone=v_phone and o.created_at>=now()-interval '1 hour')>=5 then
   raise exception 'Too many orders for this phone. Please try later.';
 end if;
 select * into cfg from public.site_settings where id=1 for share;
 if cfg.delivery_fee is null then raise exception 'Delivery is not set up yet.'; end if;
 if v_method='cod' then
   if $4 is not null or $5 is not null then raise exception 'Cash orders need no payment proof.'; end if;
 else
   if (v_method='jazzcash' and (nullif(trim(cfg.jazzcash_number),'') is null or nullif(trim(cfg.jazzcash_title),'') is null))
    or (v_method='easypaisa' and (nullif(trim(cfg.easypaisa_number),'') is null or nullif(trim(cfg.easypaisa_title),'') is null))
    or (v_method='bank' and (nullif(trim(cfg.iban),'') is null or nullif(trim(cfg.bank_title),'') is null or nullif(trim(cfg.bank_name),'') is null)) then
     raise exception 'This payment method is not available yet.';
   end if;
   if v_tx is null or v_tx !~ '^[a-zA-Z0-9][a-zA-Z0-9._/-]{2,99}$' then
     raise exception 'Enter a valid transaction ID.';
   end if;
   if v_path is null or v_path !~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.](jpg|jpeg|png|webp)$'
     or not exists(select from storage.objects f where f.bucket_id='payment-screenshots' and f.name=v_path
       and (f.metadata->>'size')::bigint between 1 and 3145728
       and f.metadata->>'mimetype'=case split_part(v_path,'.',2) when 'png' then 'image/png' when 'webp' then 'image/webp' else 'image/jpeg' end)
   then raise exception 'Upload a JPG, PNG or WebP payment screenshot up to 3 MB.'; end if;
   if exists(select from public.orders o where o.transaction_id is not null and lower(trim(o.transaction_id))=lower(v_tx)) then
     raise exception 'This transaction ID has already been used.';
   end if;
 end if;
 -- Acquire product locks in the same order across carts and cancellations.
 for line in select value from jsonb_array_elements(items)
             order by lower(value->>'product_id') collate "C",value->>'size' loop
   if jsonb_typeof(line)<>'object' then raise exception 'Invalid cart item.'; end if;
   if line-array['product_id','qty','size'] <> '{}'::jsonb
      or jsonb_typeof(line->'product_id') is distinct from 'string'
      or (line->>'product_id') !~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
      or jsonb_typeof(line->'qty') is distinct from 'number' or (line->>'qty') !~ '^[1-9][0-9]?$'
      or jsonb_typeof(line->'size') is distinct from 'string' or length(trim(line->>'size')) not between 1 and 60 then
     raise exception 'Check product, size and quantity (1 to 99).';
   end if;
   v_size:=line->>'size';
   units:=(line->>'qty')::integer;
   select * into p from public.products where id=(line->>'product_id')::uuid and is_active and in_stock for update;
   if not found or not (v_size=any(p.sizes)) then raise exception 'Product or size unavailable. Refresh your cart.'; end if;
   if snapshot @> jsonb_build_array(jsonb_build_object('product_id',p.id,'size',v_size)) then
     raise exception 'Combine duplicate sizes in your cart.';
   end if;
   if p.variant_stock is not null then
     if (p.variant_stock->>v_size)::integer < units then
       raise exception 'Not enough stock for %. Review your cart.', v_size;
     end if;
     update public.products set variant_stock=jsonb_set(
       p.variant_stock,array[v_size],to_jsonb((p.variant_stock->>v_size)::integer - units)
     ) where id=p.id;
   end if;
   amount:=amount+units*coalesce(p.sale_price,p.price);
   snapshot:=snapshot||jsonb_build_object('product_id',p.id,'product_name',p.name,'size',v_size,
     'stock_session',p.stock_session,'qty',units,'unit_price',coalesce(p.sale_price,p.price));
 end loop;
 fee:=case when amount>=cfg.free_delivery_above then 0 else cfg.delivery_fee end;
 insert into public.orders(customer_name,phone,city,address,notes,subtotal,delivery_fee,total,
   payment_method,payment_status,transaction_id,screenshot_path)
 values(v_name,v_phone,v_city,v_address,v_notes,amount,fee,amount+fee,
   v_method,case when v_method='cod' then 'cod' else 'awaiting_verification' end,v_tx,v_path)
 returning id,order_number into oid,receipt;
 insert into public.order_items(order_id,product_id,product_name,size,qty,unit_price,stock_session)
 select oid,x.* from jsonb_to_recordset(snapshot) as x(product_id uuid,product_name text,size text,qty integer,unit_price numeric,stock_session uuid);
 return receipt;
exception when unique_violation then
 get stacked diagnostics problem=constraint_name;
 if problem='orders_transaction_unique' then raise exception 'This transaction ID has already been used.'; end if;
 if problem='orders_screenshot_path_key' then raise exception 'This screenshot has already been used.'; end if;
 raise;
end $$;

-- Restore only units actually deducted by checkout. Reopening reserves them again.
create function public.aa_cancel_stock() returns trigger language plpgsql set search_path='' as $$
declare
 line public.order_items%rowtype;
 p public.products%rowtype;
 remaining bigint;
begin
 for line in select * from public.order_items
             where order_id=new.id and stock_session is not null
             order by product_id,size loop
   select * into p from public.products where id=line.product_id for update;
   if not found or p.stock_session is distinct from line.stock_session or not (p.variant_stock ? line.size) then
     if old.order_status='cancelled' then
       raise exception 'Cannot reopen this order. Check stock for % first.', line.size;
     end if;
     continue;
   end if;
   remaining:=(p.variant_stock->>line.size)::bigint +
     case when new.order_status='cancelled' then line.qty else -line.qty end;
   if remaining<0 then
     raise exception 'Not enough stock to reopen this order for %.', line.size;
   end if;
   update public.products set variant_stock=jsonb_set(p.variant_stock,array[line.size],to_jsonb(remaining))
     where id=p.id;
 end loop;
 return new;
end $$;
revoke all on function public.aa_cancel_stock() from public,anon,authenticated;
create trigger aa_cancel_stock after update of order_status on public.orders
for each row when ((old.order_status='cancelled')<>(new.order_status='cancelled'))
execute function public.aa_cancel_stock();

notify pgrst, 'reload schema';
commit;
