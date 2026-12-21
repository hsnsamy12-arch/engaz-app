-- Allow an approved provider to update only the status of requests assigned to them.
-- Apply this migration in the Supabase SQL Editor before enabling remote status updates.

begin;

grant update (status) on table public.service_requests to authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'service_requests'
      and policyname = 'service_requests_update_assigned_provider_status'
  ) then
    create policy service_requests_update_assigned_provider_status
      on public.service_requests
      for update
      to authenticated
      using (
        exists (
          select 1
          from public.provider_profiles pp
          where pp.id = service_requests.provider_id
            and pp.user_id = auth.uid()
            and pp.approval_status = 'approved'
        )
      )
      with check (
        status in ('قيد التنفيذ', 'مكتمل')
        and exists (
          select 1
          from public.provider_profiles pp
          where pp.id = service_requests.provider_id
            and pp.user_id = auth.uid()
            and pp.approval_status = 'approved'
        )
      );
  end if;
end
$$;

commit;
