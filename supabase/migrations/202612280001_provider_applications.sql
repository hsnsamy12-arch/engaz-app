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
alter table public.provider_profiles enable row level security;

alter table public.provider_profiles
  add column if not exists service_title text,
  add column if not exists location text,
  add column if not exists public_phone text;

-- Applicants can edit only their own business details while pending.
-- Existing ownership and approval_status checks remain in force.
revoke select on public.provider_profiles from anon, authenticated;
grant select (id, business_name, description, service_title, location, public_phone)
  on public.provider_profiles to anon, authenticated;
-- Authenticated providers must be able to read their own account status; keep
-- user_id and approval_status hidden from anonymous directory queries.
grant select (user_id, approval_status)
  on public.provider_profiles to authenticated;

-- Remove broad table-level write grants before granting only applicant fields.
-- Approval state is never writable through the client.
revoke insert, update on public.provider_profiles from anon, authenticated;
grant insert (user_id, business_name, description, service_title, location, public_phone, approval_status)
  on public.provider_profiles to authenticated;
grant update (business_name, description, service_title, location, public_phone)
  on public.provider_profiles to authenticated;

-- Replace existing INSERT/UPDATE policies to prevent permissive legacy
-- policies from allowing an applicant to change ownership or approval state.
do $$
declare
  policy_row record;
begin
  for policy_row in
    select policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = 'provider_profiles'
      and cmd in ('INSERT', 'UPDATE', 'ALL')
  loop
    execute format('drop policy if exists %I on public.provider_profiles', policy_row.policyname);
  end loop;
end
$$;

create policy provider_profiles_applicant_insert_pending
on public.provider_profiles
for insert
to authenticated
with check (user_id = auth.uid() and approval_status = 'pending');

create policy provider_profiles_applicant_update_pending
on public.provider_profiles
for update
to authenticated
using (user_id = auth.uid() and approval_status = 'pending')
with check (user_id = auth.uid() and approval_status = 'pending');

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

-- Applicants may inspect only their own pending/reviewed application.
drop policy if exists provider_profiles_applicant_read_own on public.provider_profiles;
create policy provider_profiles_applicant_read_own
on public.provider_profiles
for select
to authenticated
using (user_id = auth.uid());

-- Only authenticated administrators and deputies may inspect pending/rejected
-- applications. Applicant ownership policies remain separate.
drop policy if exists provider_profiles_admin_read on public.provider_profiles;
create policy provider_profiles_admin_read
on public.provider_profiles
for select
to authenticated
using ((select public.current_user_role()) in ('admin', 'deputy_admin'));

-- The admin review screen reads the applicant's name and phone through the
-- profiles relation. Keep customer self-read intact and grant admin/deputy
-- visibility without exposing profiles to anonymous users.
drop policy if exists profiles_admin_read on public.profiles;
create policy profiles_admin_read
on public.profiles
for select
to authenticated
using ((select public.current_user_role()) in ('admin', 'deputy_admin'));

-- Approval is performed only through a SECURITY DEFINER RPC. Do not grant
-- direct approval_status updates to authenticated users: the existing owner
-- update policy must never let an applicant approve their own record.
revoke update (approval_status) on public.provider_profiles from authenticated;

create or replace function public.engaz_review_provider_application(
  p_provider_id uuid,
  p_decision text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  if auth.uid() is null
     or (select public.current_user_role()) not in ('admin', 'deputy_admin') then
    raise exception 'Not authorized';
  end if;

  if p_decision not in ('approved', 'rejected') then
    raise exception 'Invalid decision';
  end if;

  update public.provider_profiles
     set approval_status = p_decision
   where id = p_provider_id
     and approval_status = 'pending'
  returning user_id into v_user_id;

  if not found then
    raise exception 'Application not found or already reviewed';
  end if;

  -- Approved applicants become provider accounts; rejected applicants retain
  -- their customer role. Never overwrite admin/deputy_admin privileges.
  if p_decision = 'approved' then
    update public.profiles
       set role = 'provider'
     where id = v_user_id
       and role = 'customer';
  end if;
end;
$$;

revoke all on function public.engaz_review_provider_application(uuid, text) from public, anon;
grant execute on function public.engaz_review_provider_application(uuid, text) to authenticated;

create or replace function public.engaz_list_pending_provider_applications()
returns table (
  id uuid,
  user_id uuid,
  business_name text,
  description text,
  service_title text,
  location text,
  public_phone text,
  approval_status text,
  applicant_full_name text,
  applicant_phone text
)
language sql
stable
security definer
set search_path = ''
as $$
  select pp.id, pp.user_id, pp.business_name, pp.description,
         pp.service_title, pp.location, pp.public_phone,
         pp.approval_status, p.full_name, p.phone
  from public.provider_profiles pp
  left join public.profiles p on p.id = pp.user_id
  where pp.approval_status = 'pending'
    and auth.uid() is not null
    and (select public.current_user_role()) in ('admin', 'deputy_admin')
  order by pp.id asc;
$$;

revoke all on function public.engaz_list_pending_provider_applications() from public, anon;
grant execute on function public.engaz_list_pending_provider_applications() to authenticated;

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
