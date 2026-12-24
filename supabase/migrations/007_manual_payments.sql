-- Upgrade an existing shop after 001-006. Deploy together with the Worker.
begin;

alter table public.site_settings
 add column cod_enabled boolean not null default true,
 add column jazzcash_enabled boolean not null default false,
 add column easypaisa_enabled boolean not null default false,
 add column bank_enabled boolean not null default false;
update public.site_settings set
 jazzcash_enabled=coalesce(trim(jazzcash_title),'')<>'' and coalesce(trim(jazzcash_number),'')<>'',
 easypaisa_enabled=coalesce(trim(easypaisa_title),'')<>'' and coalesce(trim(easypaisa_number),'')<>'',
 bank_enabled=coalesce(trim(bank_title),'')<>'' and coalesce(trim(bank_name),'')<>'' and coalesce(trim(iban),'')<>'';
alter table public.site_settings add constraint enabled_accounts check(
 (not jazzcash_enabled or (coalesce(trim(jazzcash_title),'')<>'' and coalesce(trim(jazzcash_number),'')<>'')) and
 (not easypaisa_enabled or (coalesce(trim(easypaisa_title),'')<>'' and coalesce(trim(easypaisa_number),'')<>'')) and
 (not bank_enabled or (coalesce(trim(bank_title),'')<>'' and coalesce(trim(bank_name),'')<>'' and coalesce(trim(iban),'')<>''))
);
grant select(cod_enabled,jazzcash_enabled,easypaisa_enabled,bank_enabled) on public.site_settings to anon;
-- Only return the selected, enabled destination through a valid checkout quote.
revoke select(jazzcash_number,jazzcash_title,easypaisa_number,easypaisa_title,
 bank_name,iban,bank_title) on public.site_settings from anon;

-- Replace only the legacy checks involving payment status, including unnamed checks.
do $$
declare c record;
begin
 for c in select conname from pg_constraint where conrelid='public.orders'::regclass
   and contype='c' and pg_get_constraintdef(oid) like '%payment_status%' loop
   execute format('alter table public.orders drop constraint %I',c.conname);
 end loop;
end $$;
drop index public.orders_transaction_unique;
alter table public.orders add column sender_name text, add column sender_number text,
 add column rejection_reason text, add column payment_account jsonb;
update public.orders set payment_status=case payment_status
 when 'cod' then 'cod_pending' when 'verified' then 'paid'
 when 'awaiting_verification' then 'under_verification' else payment_status end;
alter table public.orders add constraint payment_kind check (
 (payment_method='cod' and payment_status in ('cod_pending','paid','refunded')
  and transaction_id is null and screenshot_path is null and sender_name is null and sender_number is null)
 or (payment_method<>'cod' and payment_status in ('under_verification','paid','rejected','refunded')
  and transaction_id is not null)
), add constraint shipping_gate check(order_status not in ('shipped','delivered')
  or payment_status in ('cod_pending','paid','refunded'));
-- Keep historical WebP readable. New uploads must pass both Worker and bucket checks.
drop policy aa_proof_upload on storage.objects;
update storage.buckets set public=false, allowed_mime_types=array['image/jpeg','image/png'],file_size_limit=3145728
 where id='payment-screenshots';

create table public.payment_attempts (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references public.orders(id),
 method text not null, transaction_id text not null,
 submitted_at timestamptz not null default now()
);
create unique index attempts_method_tx on public.payment_attempts(method,lower(trim(transaction_id)));
create index attempts_order on public.payment_attempts(order_id,submitted_at);
insert into public.payment_attempts(order_id,method,transaction_id,submitted_at)
 select id,payment_method,transaction_id,created_at from public.orders where transaction_id is not null;

create table public.admin_history (
 id bigint generated always as identity primary key,
 order_id uuid references public.orders(id), admin_id uuid, action text not null,
 changes jsonb not null, created_at timestamptz not null default now()
);
create index history_order on public.admin_history(order_id,created_at desc);
alter table public.payment_attempts enable row level security;
alter table public.admin_history enable row level security;
revoke all on public.payment_attempts,public.admin_history from public,anon,authenticated;
grant select on public.payment_attempts,public.admin_history to authenticated;
create policy admin_history_read on public.admin_history for select to authenticated using ((select public.is_admin()));
create policy attempts_read on public.payment_attempts for select to authenticated using ((select public.is_admin()));
-- All payment transitions must go through the checked functions below.
revoke update,insert,delete on public.orders,public.order_items from authenticated;
grant update(order_status,admin_note) on public.orders to authenticated;
revoke insert,delete on public.site_settings from authenticated;

create function public.aa_audit() returns trigger language plpgsql security definer set search_path='' as $$
declare delta jsonb; oid uuid; actor uuid:=auth.uid(); label text;
begin
 select jsonb_object_agg(n.key,jsonb_build_object('from',to_jsonb(old)->n.key,'to',n.value))
 into delta from jsonb_each(to_jsonb(new)) n
 where n.key<>'updated_at' and n.value is distinct from (to_jsonb(old)->n.key);
 if delta is null then return new; end if;
 if tg_table_name='orders' then
   oid:=new.id;
   label:=case when delta?'transaction_id' then 'Customer correction'
               when delta?'payment_status' then 'Payment review' else 'Order update' end;
   if label='Customer correction' then actor:=null; end if;
 else label:='Settings update'; end if;
 insert into public.admin_history(order_id,admin_id,action,changes) values(oid,actor,label,delta);
 return new;
end $$;
revoke all on function public.aa_audit() from public,anon,authenticated;
create trigger aa_order_history after update on public.orders for each row execute function public.aa_audit();
create trigger aa_settings_history after update on public.site_settings for each row execute function public.aa_audit();

drop function public.place_order(jsonb,jsonb,text,text,text);
drop function public.track_order(text,text);
create function public.checkout_quote(items jsonb,payment_method text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 cfg public.site_settings%rowtype;
 p public.products%rowtype;
 line jsonb;
 snapshot jsonb:='[]';
 v_size text;
 units integer;
 amount numeric:=0;
 fee numeric;
 v_method text:=$2;
 dest jsonb;
begin
 if jsonb_typeof(items) is distinct from 'array' then raise exception 'Invalid cart.'; end if;
 if jsonb_array_length(items) not between 1 and 40 or octet_length(items::text)>24000 then
   raise exception 'Cart must have 1 to 40 lines.';
 end if;
 if v_method is null or v_method not in ('cod','jazzcash','easypaisa','bank') then
   raise exception 'Choose a payment method.';
 end if;
 select * into cfg from public.site_settings where id=1 for share;
 if cfg.delivery_fee is null then raise exception 'Delivery is not set up yet.'; end if;
 if not (to_jsonb(cfg)->>(v_method||'_enabled'))::boolean then
   raise exception 'This payment method is not available.';
 end if;
 if v_method<>'cod' then
   dest:=jsonb_build_object('title',trim(to_jsonb(cfg)->>(v_method||'_title')),
     'number',trim(case when v_method='bank' then cfg.iban else to_jsonb(cfg)->>(v_method||'_number') end),
     'institution',case v_method when 'bank' then trim(cfg.bank_name) when 'jazzcash' then 'JazzCash' else 'Easypaisa' end);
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
   end if;
   amount:=amount+units*coalesce(p.sale_price,p.price);
   snapshot:=snapshot||jsonb_build_object('product_id',p.id,'product_name',p.name,'size',v_size,
     'qty',units,'unit_price',coalesce(p.sale_price,p.price));
 end loop;
 fee:=case when amount>=cfg.free_delivery_above then 0 else cfg.delivery_fee end;
 return jsonb_build_object('lines',snapshot,'subtotal',amount,'fee',fee,'total',amount+fee,'destination',dest);
end $$;

create function public.place_order(customer jsonb,items jsonb,payment_method text,expected_quote jsonb,
 transaction_id text default null,screenshot_path text default null,sender_name text default null,sender_number text default null)
returns text language plpgsql security definer set search_path='' as $$
declare
 v_name text:=trim(customer->>'name');
 v_phone text:=public.aa_mobile(customer->>'phone');
 v_city text:=trim(customer->>'city');
 v_address text:=trim(customer->>'address');
 v_notes text:=nullif(trim(customer->>'notes'),'');
 v_method text:=$3;
 v_tx text:=nullif(trim($5),'');
 v_path text:=$6;
 v_sender text:=nullif(trim($7),'');
 v_mobile text:=public.aa_mobile($8);
 reviewed jsonb;
 line jsonb;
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
 perform pg_advisory_xact_lock(12701,hashtext(v_phone));
 if (select count(*) from public.orders o where o.phone=v_phone and o.created_at>=now()-interval '1 hour')>=5 then
   raise exception 'Too many orders for this phone. Please try later.';
 end if;
 if v_method='cod' then
   if coalesce($5,$6,$7,$8) is not null then raise exception 'Cash orders need no transfer details.'; end if;
 else
   if v_tx is null or v_tx !~ '^[a-zA-Z0-9][a-zA-Z0-9._/-]{2,99}$' then raise exception 'Enter a valid transaction ID.'; end if;
   if v_sender is null or length(v_sender) not between 2 and 100 or v_sender ~ '[[:cntrl:]]'
      or v_mobile is null or v_mobile !~ '^03[0-9]{9}$' or length($8)>24 then
     raise exception 'Enter the sender name and Pakistani mobile number.';
   end if;
   if v_path is not null and (v_path !~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.](jpg|png)$'
     or not exists(select from storage.objects f where f.bucket_id='payment-screenshots' and f.name=v_path
       and (f.metadata->>'size')::bigint between 1 and 3145728
       and f.metadata->>'mimetype'=case split_part(v_path,'.',2) when 'png' then 'image/png' else 'image/jpeg' end))
     then raise exception 'Upload a JPG or PNG screenshot up to 3 MB.'; end if;
 end if;
 -- Recompute inside the same transaction as the stock deduction, even for COD.
 reviewed:=public.checkout_quote(items,v_method);
 if reviewed is distinct from expected_quote then raise exception 'Order details have changed. Review the cart before paying.'; end if;
 for line in select value from jsonb_array_elements(reviewed->'lines') loop
   update public.products set variant_stock=jsonb_set(variant_stock,array[line->>'size'],
     to_jsonb((variant_stock->>(line->>'size'))::integer-(line->>'qty')::integer))
   where id=(line->>'product_id')::uuid and variant_stock is not null;
 end loop;
 insert into public.orders(customer_name,phone,city,address,notes,subtotal,delivery_fee,total,
   payment_method,payment_status,transaction_id,screenshot_path,sender_name,sender_number,payment_account)
 values(v_name,v_phone,v_city,v_address,v_notes,(reviewed->>'subtotal')::numeric,(reviewed->>'fee')::numeric,
   (reviewed->>'total')::numeric,v_method,case when v_method='cod' then 'cod_pending' else 'under_verification' end,
   v_tx,v_path,v_sender,v_mobile,reviewed->'destination') returning id,order_number into oid,receipt;
 insert into public.order_items(order_id,product_id,product_name,size,qty,unit_price,stock_session)
 select oid,x.*,p.stock_session from jsonb_to_recordset(reviewed->'lines') as x(product_id uuid,product_name text,size text,qty integer,unit_price numeric)
 join public.products p on p.id=x.product_id;
 if v_method<>'cod' then
   insert into public.payment_attempts(order_id,method,transaction_id) values(oid,v_method,v_tx);
 end if;
 return receipt;
exception when unique_violation then
 get stacked diagnostics problem=constraint_name;
 if problem='attempts_method_tx' then raise exception 'This transaction ID has already been used for this payment method.'; end if;
 if problem='orders_screenshot_path_key' then raise exception 'This screenshot has already been used.'; end if;
 raise;
end $$;
create function public.track_order(order_number text,phone text)
returns table(order_status text,tracking_number text,courier_status text,payment_status text,payment_method text,rejection_reason text)
language sql stable security definer set search_path='' as $$
 select o.order_status,o.tracking_number,o.courier_status,o.payment_status,o.payment_method,
  case when o.payment_status='rejected' then coalesce(o.rejection_reason,'Please check your transaction ID or contact the store.') end
 from public.orders o where length($1)<=32 and length($2)<=24 and upper(trim($1)) ~ '^AA-[0-9]{6,19}$'
 and o.order_number=upper(trim($1)) and o.phone=public.aa_mobile($2)
$$;

create function public.correct_transfer(order_number text,phone text,new_id text)
returns void language plpgsql security definer set search_path='' as $$
declare o public.orders%rowtype;
begin
 if $3 is null or trim($3) !~ '^[a-zA-Z0-9][a-zA-Z0-9._/-]{2,99}$' then raise exception 'Enter a valid transaction ID.'; end if;
 select * into o from public.orders t where t.order_number=upper(trim($1)) and t.phone=public.aa_mobile($2)
   and t.payment_method<>'cod' and t.payment_status='rejected' and t.order_status in ('new','confirmed') for update;
 if not found then raise exception 'Check the order details and payment status.'; end if;
 insert into public.payment_attempts(order_id,method,transaction_id) values(o.id,o.payment_method,trim($3));
 update public.orders set payment_status='under_verification',transaction_id=trim($3),rejection_reason=null where id=o.id;
exception when unique_violation then raise exception 'This transaction ID has already been used for this payment method.';
end $$;

create function public.review_payment(order_id uuid,expected_update timestamptz,decision text,reason text default null)
returns void language plpgsql security definer set search_path='' as $$
declare o public.orders%rowtype; next_status text;
begin
 if not public.is_admin() then raise exception 'Admin access required.'; end if;
 select * into o from public.orders where id=$1 for update;
 if not found or o.updated_at is distinct from $2 then raise exception 'Order changed. Refresh before reviewing.'; end if;
 if decision='refund' and o.payment_status='paid' then
   next_status:='refunded';
 elsif o.order_status in ('cancelled','returned') then
   raise exception 'Payment review is closed for this order.';
 elsif decision='collect' and o.payment_status='cod_pending' then
   next_status:='paid';
 elsif decision='approve' and o.payment_status='under_verification' then
   next_status:='paid';
 elsif decision='reject' and o.payment_status='under_verification' then
   if reason is null or length(trim(reason)) not between 1 and 500 or reason !~ '[^[:space:]]' then
     raise exception 'Enter a short rejection reason for the customer.';
   end if;
   next_status:='rejected';
 else raise exception 'This payment cannot be changed that way.';
 end if;
 update public.orders set payment_status=next_status,rejection_reason=case when decision='reject' then trim(reason) end
 where id=o.id;
end $$;

create function public.payment_summary() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.is_admin() then raise exception 'Admin access required.'; end if;
 select jsonb_build_object(
 'today',count(*) filter(where created_at>=date_trunc('day',now(),'Asia/Karachi')),
 'pending',count(*) filter(where payment_status='under_verification' and order_status not in ('cancelled','returned')),
 'paid',coalesce(sum(total) filter(where payment_status='paid'),0),
 'cod',coalesce(sum(total) filter(where payment_status='cod_pending' and order_status not in ('cancelled','returned')),0))
 into result from public.orders;
 return result;
end $$;

-- The Worker alone may call guest operations. Supabase Auth checks every owner action.
revoke all on function public.checkout_quote(jsonb,text), public.place_order(jsonb,jsonb,text,jsonb,text,text,text,text),
 public.track_order(text,text),public.correct_transfer(text,text,text),public.review_payment(uuid,timestamptz,text,text),
 public.payment_summary() from public,anon,authenticated;
grant execute on function public.checkout_quote(jsonb,text), public.place_order(jsonb,jsonb,text,jsonb,text,text,text,text),
 public.track_order(text,text),public.correct_transfer(text,text,text) to service_role;
grant execute on function public.review_payment(uuid,timestamptz,text,text),public.payment_summary() to authenticated;
notify pgrst, 'reload schema';
commit;
