-- Let trusted admin roles view incoming requests and assign approved providers.
-- Apply after 20261221010000_provider_request_status.sql in Supabase SQL Editor.

begin;

grant select on table public.service_requests to authenticated;
grant select on table public.provider_profiles to authenticated;
grant update (provider_id, status) on table public.service_requests to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'service_requests'
      and policyname = 'service_requests_admin_select_all'
  ) then
    create policy service_requests_admin_select_all
      on public.service_requests
      for select
      to authenticated
      using (public.current_user_role() in ('admin', 'deputy_admin'));
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'service_requests'
      and policyname = 'service_requests_admin_assign_provider'
  ) then
    create policy service_requests_admin_assign_provider
      on public.service_requests
      for update
      to authenticated
      using (public.current_user_role() in ('admin', 'deputy_admin'))
      with check (
        public.current_user_role() in ('admin', 'deputy_admin')
        and (
          provider_id is null
          or exists (
            select 1
            from public.provider_profiles pp
            where pp.id = service_requests.provider_id
              and pp.approval_status = 'approved'
          )
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'provider_profiles'
      and policyname = 'provider_profiles_admin_read'
  ) then
    create policy provider_profiles_admin_read
      on public.provider_profiles
      for select
      to authenticated
      using (public.current_user_role() in ('admin', 'deputy_admin'));
  end if;
end
$$;

commit;
