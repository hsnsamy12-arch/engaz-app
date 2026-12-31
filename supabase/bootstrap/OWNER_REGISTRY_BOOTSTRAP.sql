-- Run once in Supabase SQL Editor AFTER migration 20270101050000.
-- First verify the intended owner account and its role:
select u.id as auth_user_id, u.email, p.role
from auth.users u
join public.profiles p on p.id = u.id
where p.role = 'admin'
order by u.created_at;

-- Copy the UUID of the verified PRIMARY OWNER only, then run the INSERT below.
-- Do not use the deputy UUID. Do not guess or copy an ID from another project.
-- The registry accepts exactly one initial row; UPDATE and DELETE are blocked.
insert into public.engaz_primary_owner_registry (singleton, owner_user_id)
values (true, '<VERIFIED_PRIMARY_OWNER_AUTH_USER_UUID>'::uuid);

-- Verify registration while signed in as the owner:
select public.is_engaz_primary_owner() as is_primary_owner;
