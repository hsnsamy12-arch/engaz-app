-- ENGAZ: private customer attachments with administrative review.
-- Upload paths: <auth.uid()>/<service_request_id>/<generated-file-name>
-- Supported formats: PDF, common images, and common audio formats.
-- This migration is for review only. It has NOT been applied to Supabase.

begin;

insert into storage.buckets (
  id, name, public, file_size_limit, allowed_mime_types
)
values (
  'request-attachments',
  'request-attachments',
  false,
  10485760,
  array[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'audio/webm',
    'audio/ogg',
    'audio/mpeg',
    'audio/mp4',
    'audio/aac'
  ]
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.service_request_attachments (
  id uuid primary key default gen_random_uuid(),
  service_request_id uuid not null
    references public.service_requests(id) on delete restrict,
  owner_id uuid not null references auth.users(id) on delete restrict,
  bucket_id text not null default 'request-attachments'
    check (bucket_id = 'request-attachments'),
  object_path text not null unique,
  file_name text not null check (length(btrim(file_name)) > 0),
  mime_type text not null check (
    mime_type in (
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'audio/webm',
      'audio/ogg',
      'audio/mpeg',
      'audio/mp4',
      'audio/aac'
    )
  ),
  file_size bigint not null check (file_size > 0 and file_size <= 10485760),
  review_status text not null default 'pending'
    check (review_status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  check (
    (review_status = 'pending' and reviewed_by is null and reviewed_at is null)
    or
    (review_status in ('approved', 'rejected')
      and reviewed_by is not null and reviewed_at is not null)
  )
);

create index if not exists service_request_attachments_request_idx
  on public.service_request_attachments(service_request_id, created_at desc);

alter table public.service_request_attachments enable row level security;

grant select, insert on public.service_request_attachments to authenticated;
grant update (review_status, reviewed_by, reviewed_at, review_note)
  on public.service_request_attachments to authenticated;
grant delete on public.service_request_attachments to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'service_request_attachments'
      and policyname = 'request_attachments_owner_or_assigned_read'
  ) then
    create policy request_attachments_owner_or_assigned_read
      on public.service_request_attachments
      for select to authenticated
      using (
        owner_id = auth.uid()
        or public.current_user_role() in ('admin', 'deputy_admin')
        or (
          review_status = 'approved'
          and exists (
            select 1
            from public.service_requests sr
            join public.provider_profiles pp on pp.id = sr.provider_id
            where sr.id = service_request_attachments.service_request_id
              and pp.user_id = auth.uid()
              and pp.approval_status = 'approved'
          )
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'service_request_attachments'
      and policyname = 'request_attachments_owner_insert_pending'
  ) then
    create policy request_attachments_owner_insert_pending
      on public.service_request_attachments
      for insert to authenticated
      with check (
        owner_id = auth.uid()
        and review_status = 'pending'
        and reviewed_by is null
        and reviewed_at is null
        and exists (
          select 1 from public.service_requests sr
          where sr.id = service_request_attachments.service_request_id
            and sr.customer_id = auth.uid()
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'service_request_attachments'
      and policyname = 'request_attachments_admin_review'
  ) then
    create policy request_attachments_admin_review
      on public.service_request_attachments
      for update to authenticated
      using (public.current_user_role() in ('admin', 'deputy_admin'))
      with check (
        public.current_user_role() in ('admin', 'deputy_admin')
        and reviewed_by = auth.uid()
        and reviewed_at is not null
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'service_request_attachments'
      and policyname = 'request_attachments_owner_delete_pending'
  ) then
    create policy request_attachments_owner_delete_pending
      on public.service_request_attachments
      for delete to authenticated
      using (owner_id = auth.uid() and review_status = 'pending');
  end if;
end
$$;

-- Storage objects remain private. Upload is allowed only when a matching
-- pending metadata row exists for a request owned by the authenticated user.
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'request_attachments_upload_owner'
  ) then
    create policy request_attachments_upload_owner
      on storage.objects
      for insert to authenticated
      with check (
        bucket_id = 'request-attachments'
        and exists (
          select 1
          from public.service_request_attachments a
          join public.service_requests sr
            on sr.id = a.service_request_id
          where a.bucket_id = objects.bucket_id
            and a.object_path = objects.name
            and a.owner_id = auth.uid()
            and a.review_status = 'pending'
            and sr.customer_id = auth.uid()
            and split_part(objects.name, '/', 1) = auth.uid()::text
            and split_part(objects.name, '/', 2) = a.service_request_id::text
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'request_attachments_read_authorized'
  ) then
    create policy request_attachments_read_authorized
      on storage.objects
      for select to authenticated
      using (
        bucket_id = 'request-attachments'
        and (
          exists (
            select 1
            from public.service_request_attachments a
            where a.bucket_id = objects.bucket_id
              and a.object_path = objects.name
              and a.owner_id = auth.uid()
          )
          or public.current_user_role() in ('admin', 'deputy_admin')
          or exists (
            select 1
            from public.service_request_attachments a
            join public.service_requests sr
              on sr.id = a.service_request_id
            join public.provider_profiles pp
              on pp.id = sr.provider_id
            where a.bucket_id = objects.bucket_id
              and a.object_path = objects.name
              and a.review_status = 'approved'
              and pp.user_id = auth.uid()
              and pp.approval_status = 'approved'
          )
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'request_attachments_delete_owner_pending'
  ) then
    create policy request_attachments_delete_owner_pending
      on storage.objects
      for delete to authenticated
      using (
        bucket_id = 'request-attachments'
        and exists (
          select 1
          from public.service_request_attachments a
          where a.bucket_id = objects.bucket_id
            and a.object_path = objects.name
            and a.owner_id = auth.uid()
            and a.review_status = 'pending'
        )
      );
  end if;
end
$$;

commit;
