-- ENGAZ: enforce request lifecycle transitions and keep an append-only audit trail.
-- Review the live schema and existing RLS policies before applying this migration.
-- This file is committed to a review branch only; it is NOT executed by the app.

begin;

create table if not exists public.service_request_status_events (
  id uuid primary key default gen_random_uuid(),
  service_request_id uuid not null
    references public.service_requests(id) on delete restrict,
  old_status text not null,
  new_status text not null,
  old_provider_id uuid references public.provider_profiles(id) on delete set null,
  new_provider_id uuid references public.provider_profiles(id) on delete set null,
  actor_id uuid references auth.users(id) on delete set null,
  actor_role text not null,
  created_at timestamptz not null default now()
);

create index if not exists service_request_status_events_request_idx
  on public.service_request_status_events(service_request_id, created_at desc);

alter table public.service_request_status_events enable row level security;

grant select on public.service_request_status_events to authenticated;
revoke insert, update, delete, truncate
  on public.service_request_status_events from anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'service_request_status_events'
      and policyname = 'service_request_status_events_admin_read'
  ) then
    create policy service_request_status_events_admin_read
      on public.service_request_status_events
      for select to authenticated
      using (public.current_user_role() in ('admin', 'deputy_admin'));
  end if;
end
$$;

create or replace function public.enforce_service_request_transition()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_role text;
  allowed_transition boolean := false;
begin
  if new.status is not distinct from old.status
     and new.provider_id is not distinct from old.provider_id then
    return new;
  end if;

  actor_role := coalesce(public.current_user_role(), '');

  if new.provider_id is distinct from old.provider_id then
    if actor_role not in ('admin', 'deputy_admin') then
      raise exception 'غير مصرح بتغيير مقدم الخدمة المسؤول.';
    end if;

    if new.provider_id is not null and not exists (
      select 1
      from public.provider_profiles pp
      where pp.id = new.provider_id
        and pp.approval_status = 'approved'
    ) then
      raise exception 'لا يمكن إسناد الطلب إلا إلى مقدم خدمة معتمد.';
    end if;
  end if;

  if new.status is distinct from old.status then
    if actor_role = 'provider' then
      if new.provider_id is distinct from old.provider_id
         or not exists (
           select 1
           from public.provider_profiles pp
           where pp.id = old.provider_id
             and pp.user_id = auth.uid()
             and pp.approval_status = 'approved'
         ) then
        raise exception 'لا يمكنك تحديث طلب غير مسند إلى حسابك المعتمد.';
      end if;

      allowed_transition :=
        (old.status = 'تم تحويله لمقدم الخدمة' and new.status = 'قيد التنفيذ')
        or
        (old.status = 'قيد التنفيذ' and new.status = 'مكتمل');

    elsif actor_role in ('admin', 'deputy_admin') then
      allowed_transition := case old.status
        when 'pending' then new.status in (
          'قيد المراجعة', 'تم قبول الطلب', 'تم تحويله لمقدم الخدمة', 'مرفوض'
        )
        when 'قيد المراجعة' then new.status in (
          'تم قبول الطلب', 'تم تحويله لمقدم الخدمة', 'مرفوض'
        )
        when 'تم قبول الطلب' then new.status in (
          'تم تحويله لمقدم الخدمة', 'قيد التنفيذ', 'مرفوض'
        )
        when 'تم تحويله لمقدم الخدمة' then new.status in (
          'قيد التنفيذ', 'مرفوض'
        )
        when 'قيد التنفيذ' then new.status in ('مكتمل', 'مرفوض')
        else false
      end;
    else
      raise exception 'غير مصرح بتغيير حالة الطلب.';
    end if;

    if not allowed_transition then
      raise exception 'انتقال حالة الطلب غير مسموح من % إلى %.',
        old.status, new.status;
    end if;

  end if;

  if new.status is distinct from old.status
     or new.provider_id is distinct from old.provider_id then
    insert into public.service_request_status_events (
      service_request_id, old_status, new_status,
      old_provider_id, new_provider_id, actor_id, actor_role
    ) values (
      old.id, old.status, new.status,
      old.provider_id, new.provider_id, auth.uid(), actor_role
    );
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_service_request_transition()
  from public, anon, authenticated;

drop trigger if exists service_request_transition_guard
  on public.service_requests;

create trigger service_request_transition_guard
before update of status, provider_id on public.service_requests
for each row
execute function public.enforce_service_request_transition();

commit;
