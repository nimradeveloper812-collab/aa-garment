-- Run as postgres. These permission checks do not create an order or advance its sequence.
begin;
do $$
begin
 if (select count(*) from pg_tables where schemaname='public' and rowsecurity and tablename in
 ('admin_users','orders','order_items','categories','products','site_settings','inquiries','payment_attempts','admin_history'))<>9
 then raise exception 'RLS missing'; end if;
 if not exists(select from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='orders')
 then raise exception 'Enable orders for Realtime'; end if;
 if not exists(select from storage.buckets where id='payment-screenshots' and not public and file_size_limit=3145728
 and allowed_mime_types=array['image/jpeg','image/png'])
 then raise exception 'Check private bucket'; end if;
 if not exists(select from storage.buckets where id='product-images' and public)
 then raise exception 'Check image bucket'; end if;
 if has_table_privilege('anon','public.orders','SELECT') or has_table_privilege('anon','public.orders','INSERT')
 or has_table_privilege('anon','public.order_items','SELECT') or has_table_privilege('anon','public.inquiries','SELECT')
 or has_column_privilege('anon','public.site_settings','pickup_address','SELECT')
 or has_column_privilege('anon','public.site_settings','iban','SELECT')
 or has_column_privilege('anon','public.site_settings','jazzcash_number','SELECT')
 or has_column_privilege('anon','public.site_settings','easypaisa_number','SELECT')
 or has_table_privilege('anon','public.payment_attempts','SELECT')
 or has_table_privilege('anon','public.admin_history','SELECT')
 or has_column_privilege('authenticated','public.orders','payment_status','UPDATE')
 or has_column_privilege('anon','public.site_settings','shipper_phone','SELECT') then raise exception 'Guest permissions too broad'; end if;
 if has_function_privilege('anon','public.place_order(jsonb,jsonb,text,jsonb,text,text,text,text)','execute')
 or has_function_privilege('authenticated','public.place_order(jsonb,jsonb,text,jsonb,text,text,text,text)','execute')
 or has_function_privilege('anon','public.correct_transfer(text,text,text)','execute')
 or has_function_privilege('anon','public.checkout_quote(jsonb,text)','execute')
 or has_function_privilege('anon','public.review_payment(uuid,timestamptz,text,text)','execute')
 or not has_function_privilege('service_role','public.checkout_quote(jsonb,text)','execute')
 then raise exception 'Check payment function permissions'; end if;
end $$;
set local role anon;
do $$
begin
 if exists(select from public.products where not is_active) then raise exception 'Inactive product visible'; end if;
 if not exists(select id from public.site_settings where id=1) then raise exception 'Settings missing'; end if;
 if has_function_privilege('anon','public.track_order(text,text)','execute') then raise exception 'Tracking must go through the Worker'; end if;
 insert into public.inquiries(name,phone,message) values('Test buyer','03000000000','Permission check');
end $$;
rollback;
select 'Shop permission checks passed' as result;
