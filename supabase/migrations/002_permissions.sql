begin;
create function public.is_admin() returns boolean language sql stable security definer
set search_path='' as $$
 select exists(select 1 from public.admin_users where user_id=(select auth.uid()))
$$;
revoke all on function public.is_admin() from public,anon;
grant execute on function public.is_admin() to authenticated,service_role;
grant usage on schema public to anon,authenticated,service_role;
do $$
declare t text;
begin
  foreach t in array array['admin_users','categories','products','site_settings','orders','order_items','inquiries'] loop
    execute format('create policy aa_admin on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))',t);
  end loop;
end $$;
grant select on public.categories,public.products to anon;
create policy browse_categories on public.categories for select to anon,authenticated using (true);
create policy browse_products on public.products for select to anon,authenticated using (is_active);
grant select(id,jazzcash_number,jazzcash_title,easypaisa_number,easypaisa_title,bank_name,iban,bank_title,
  whatsapp_number,whatsapp_default_message,instagram_url,tiktok_url,email,delivery_fee,free_delivery_above,about_text)
on public.site_settings to anon;
create policy browse_settings on public.site_settings for select to anon using (true);
grant insert(name,phone,email,message) on public.inquiries to anon;
create policy submit_inquiry on public.inquiries for insert to anon with check(status='new');

-- Default order numbers for privileged manual inserts without granting direct sequence access.
create function public.aa_number() returns trigger language plpgsql security definer set search_path='' as $$
declare n text;
begin
 if new.order_number is not null then return new; end if;
 n:=nextval('public.order_number_seq')::text;
 new.order_number:='AA-'||lpad(n,greatest(6,length(n)),'0'); return new;
end $$;
revoke all on function public.aa_number() from public,anon;

create trigger aa_assign before insert on public.orders for each row execute function public.aa_number();
do $$
begin
 if exists(select from pg_publication where pubname='supabase_realtime' and not puballtables)
 and not exists(select from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='orders') then
   alter publication supabase_realtime add table public.orders;
 end if;
end $$;
commit;

