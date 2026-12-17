begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('product-images','product-images',true,5242880,array['image/jpeg','image/png','image/webp']),
 ('payment-screenshots','payment-screenshots',false,3145728,array['image/jpeg','image/png','image/webp']);
create policy aa_image_read on storage.objects for select to anon,authenticated
 using(bucket_id='product-images');
create policy aa_manage_files on storage.objects for all to authenticated
 using(bucket_id in ('product-images','payment-screenshots') and (select public.is_admin()))
 with check(bucket_id in ('product-images','payment-screenshots') and (select public.is_admin()));
create policy aa_proof_upload on storage.objects for insert to anon
 with check(bucket_id='payment-screenshots'
   and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.](jpg|jpeg|png|webp)$');
commit;
