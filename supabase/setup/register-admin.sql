-- Run once in SQL Editor after creating the owner in Authentication > Users.
-- Replace the placeholder with the confirmed owner's User UID, never a password.
begin;
do $$
declare owner_id uuid := 'REPLACE_WITH_OWNER_UID';
begin
 if not exists (select 1 from auth.users where id=owner_id and email_confirmed_at is not null)
 then raise exception 'Check the owner UID and confirm the email first.'; end if;
 if exists(select 1 from public.admin_users where user_id<>owner_id)
 then raise exception 'An admin already exists. Verify the owner before making changes.'; end if;
 insert into public.admin_users(user_id) values(owner_id) on conflict do nothing;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 if public.is_admin() is not true then raise exception 'Owner check failed'; end if;
end $$;
commit;
select count(*) as admin_count from public.admin_users;
