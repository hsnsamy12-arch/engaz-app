-- Private request attachments: private Storage bucket + metadata + RLS.
-- Apply in Supabase SQL Editor only after reviewing the target project's existing policies.
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'request-attachments',
  'request-attachments',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update
set public = false,
    file_size_limit = 10485760,
    allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.service_request_attachments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests(id) on delete restrict,
  customer_id uuid not null references auth.users(id) on delete restrict,
  storage_path text not null unique,
  original_name text not null check (length(btrim(original_name)) between 1 and 255),
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  size_bytes bigint not null check (size_bytes between 1 and 10485760),
  review_status text not null default 'pending'
    check (review_status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references auth.users(id) on delete restrict,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint attachment_review_audit_consistent check (
    (review_status = 'pending' and reviewed_by is null and reviewed_at is null)
    or
    (review_status in ('approved', 'rejected') and reviewed_by is not null and reviewed_at is not null)
  )
);

create index if not exists service_request_attachments_request_idx
  on public.service_request_attachments(request_id, created_at);

create index if not exists service_request_attachments_customer_idx
  on public.service_request_attachments(customer_id, created_at);

alter table public.service_request_attachments enable row level security;

revoke all on public.service_request_attachments from anon;
grant select, insert on public.service_request_attachments to authenticated;
grant update (review_status, reviewed_by, reviewed_at)
  on public.service_request_attachments to authenticated;
revoke delete, truncate on public.service_request_attachments from anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'service_request_attachments'
      and policyname = 'request_attachments_select_authorized'
  ) then
    create policy request_attachments_select_authorized
      on public.service_request_attachments
      for select to authenticated
      using (
        (
          customer_id = auth.uid()
          and exists (
            select 1
            from public.service_requests sr
            where sr.id = service_request_attachments.request_id
              and sr.customer_id = auth.uid()
          )
        )
        or public.current_user_role() in ('admin', 'deputy_admin')
        or (
          review_status = 'approved'
          and exists (
            select 1
            from public.service_requests sr
            join public.provider_profiles pp on pp.id = sr.provider_id
            where sr.id = service_request_attachments.request_id
              and pp.user_id = auth.uid()
              and pp.approval_status = 'approved'
          )
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'service_request_attachments'
      and policyname = 'request_attachments_insert_owner'
  ) then
    create policy request_attachments_insert_owner
      on public.service_request_attachments
      for insert to authenticated
      with check (
        customer_id = auth.uid()
        and review_status = 'pending'
        and reviewed_by is null
        and reviewed_at is null
        and storage_path like auth.uid()::text || '/' || request_id::text || '/%'
        and exists (
          select 1 from public.service_requests sr
          where sr.id = request_id and sr.customer_id = auth.uid()
        )
      );
  end if;

  -- Recreate this policy so rerunning the migration also applies the
  -- pending-only review restriction (reviewed records cannot be changed again).
  drop policy if exists request_attachments_review_admin
    on public.service_request_attachments;

  create policy request_attachments_review_admin
    on public.service_request_attachments
    for update to authenticated
    using (
      public.current_user_role() in ('admin', 'deputy_admin')
      and review_status = 'pending'
    )
    with check (
      public.current_user_role() in ('admin', 'deputy_admin')
      and reviewed_by = auth.uid()
      and reviewed_at is not null
      and review_status in ('approved', 'rejected')
    );
end
$$;

-- Object upload is allowed only beneath the authenticated customer's own request.
drop policy if exists request_attachments_storage_insert_owner on storage.objects;
create policy request_attachments_storage_insert_owner
  on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'request-attachments'
    and array_length(storage.foldername(name), 1) = 2
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1 from public.service_requests sr
      where sr.id::text = (storage.foldername(name))[2]
        and sr.customer_id = auth.uid()
    )
  );

drop policy if exists request_attachments_storage_select_authorized on storage.objects;
create policy request_attachments_storage_select_authorized
  on storage.objects
  for select to authenticated
  using (
    bucket_id = 'request-attachments'
    and exists (
      select 1
      from public.service_request_attachments a
      where a.storage_path = storage.objects.name
        and (
          (
            a.customer_id = auth.uid()
            and exists (
              select 1
              from public.service_requests sr_owner
              where sr_owner.id = a.request_id
                and sr_owner.customer_id = auth.uid()
            )
          )
          or public.current_user_role() in ('admin', 'deputy_admin')
          or (
            a.review_status = 'approved'
            and exists (
              select 1
              from public.service_requests sr
              join public.provider_profiles pp on pp.id = sr.provider_id
              where sr.id = a.request_id
                and pp.user_id = auth.uid()
                and pp.approval_status = 'approved'
            )
          )
        )
    )
  );

-- Deliberately no client UPDATE or DELETE policy for stored files.
commit;
