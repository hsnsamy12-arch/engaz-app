-- ENGAZ Supabase foundation migration
-- REVIEW ONLY: do not run until the project owner approves.
-- Extends the existing profiles/provider_profiles/service_requests schema.
-- Does not delete or rewrite existing records.

begin;

-- 1) Keep the existing profile table and role model; create a customer profile
-- automatically for each newly registered Auth user. Client metadata can never
-- assign privileged roles.
create or replace function public.engaz_handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    'customer'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists engaz_on_auth_user_created on auth.users;
create trigger engaz_on_auth_user_created
after insert on auth.users
for each row execute procedure public.engaz_handle_new_auth_user();

-- 2) Add provider directory fields to the existing provider_profiles table.
alter table public.provider_profiles
  add column if not exists service_title text,
  add column if not exists location text,
  add column if not exists public_phone text;

-- Applicants can edit only their own business details while pending.
-- Existing ownership and approval_status checks remain in force.
revoke select on public.provider_profiles from anon, authenticated;
grant select (id, business_name, description, service_title, location, public_phone)
  on public.provider_profiles to anon, authenticated;
grant insert on public.provider_profiles to authenticated;
grant update (business_name, description, service_title, location, public_phone)
  on public.provider_profiles to authenticated;

create or replace view public.engaz_approved_providers
with (security_invoker = true)
as
select id, business_name, description, service_title, location, public_phone
from public.provider_profiles
where approval_status = 'approved';
grant select on public.engaz_approved_providers to anon, authenticated;

drop policy if exists provider_profiles_read_approved_directory on public.provider_profiles;
create policy provider_profiles_read_approved_directory
on public.provider_profiles
for select
to anon, authenticated
using (approval_status = 'approved');

-- Only a real profile with admin role may approve/reject provider profiles.
grant update (approval_status) on public.provider_profiles to authenticated;
drop policy if exists provider_profiles_admin_review on public.provider_profiles;
create policy provider_profiles_admin_review
on public.provider_profiles
for update
to authenticated
using ((select public.current_user_role()) in ('admin', 'deputy_admin'))
with check (
  (select public.current_user_role()) in ('admin', 'deputy_admin')
  and approval_status in ('pending', 'approved', 'rejected')
);

-- 3) Extend the existing requests table with fields used by the ENGAZ form.
alter table public.service_requests
  add column if not exists customer_name text,
  add column if not exists customer_phone text,
  add column if not exists service_title text,
  add column if not exists location text;

grant select, insert on public.service_requests to authenticated;
grant update (status, provider_id) on public.service_requests to authenticated;

-- Admins can review and route requests. Customers and assigned providers retain
-- the existing row-level policies; these policies do not grant anonymous access.
drop policy if exists service_requests_admin_read on public.service_requests;
create policy service_requests_admin_read
on public.service_requests
for select
to authenticated
using ((select public.current_user_role()) in ('admin', 'deputy_admin'));

drop policy if exists service_requests_admin_update on public.service_requests;
create policy service_requests_admin_update
on public.service_requests
for update
to authenticated
using ((select public.current_user_role()) in ('admin', 'deputy_admin'))
with check ((select public.current_user_role()) in ('admin', 'deputy_admin'));

-- Ensure the public directory exposes only approved provider rows through RLS.
-- The base table contains contact information: only public_phone is intended
-- for customer display; do not expose profiles or applicant email addresses.

commit;

-- REQUIRED MANUAL ADMIN BOOTSTRAP:
-- After creating the owner's account and verifying its UUID, promote that
-- exact profile through the Supabase SQL editor in a separately reviewed step:
-- update public.profiles set role = 'admin' where id = '<verified-auth-user-uuid>';
-- Never run a blanket role update and never accept role from client metadata.
