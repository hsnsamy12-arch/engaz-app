-- ENGAZ marketplace hardening companion migration
-- Requires 20261231010000_marketplace_private_schema.sql to be applied first.
-- Apply only to a disposable Supabase project for testing until separately approved.
begin;

do $$
begin
  if to_regclass('public.marketplace_listings') is null
     or to_regclass('public.marketplace_listing_media') is null then
    raise exception 'Marketplace base schema is missing; apply the prerequisite migration first';
  end if;
  if to_regprocedure('public.current_user_role()') is null then
    raise exception 'Required role helper public.current_user_role() is missing';
  end if;
end
$$;

alter table public.marketplace_listings
  add column if not exists rejection_reason text,
  add column if not exists archived_at timestamptz,
  add column if not exists archived_by uuid references auth.users(id) on delete restrict,
  add column if not exists archive_reason text,
  add column if not exists is_archived boolean not null default false;

alter table public.marketplace_listing_media
  add column if not exists is_removed boolean not null default false,
  add column if not exists removed_at timestamptz,
  add column if not exists removed_by uuid references auth.users(id) on delete restrict,
  add column if not exists removal_reason text;

create table if not exists public.marketplace_listing_events (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.marketplace_listings(id) on delete restrict,
  actor_user_id uuid references auth.users(id) on delete restrict,
  actor_role text not null,
  event_type text not null check (event_type in (
    'submitted','approved','rejected','published','unpublished',
    'material_edit_submitted','archived','restored',
    'media_added','media_removed','listing_updated','resubmitted'
  )),
  from_status text,
  to_status text,
  reason text,
  request_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default clock_timestamp()
);

create index if not exists marketplace_listing_events_listing_time_idx
  on public.marketplace_listing_events(listing_id, created_at desc);

alter table public.marketplace_listing_events enable row level security;
revoke all on public.marketplace_listing_events from anon, authenticated;
grant select on public.marketplace_listing_events to authenticated;

drop policy if exists marketplace_listing_events_admin_read on public.marketplace_listing_events;
create policy marketplace_listing_events_admin_read
on public.marketplace_listing_events for select
to authenticated
using (public.current_user_role() in ('admin','deputy_admin'));

create or replace function public.reject_marketplace_event_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  raise exception 'Marketplace audit events are append-only';
end;
$$;

drop trigger if exists marketplace_listing_events_no_mutation on public.marketplace_listing_events;
create trigger marketplace_listing_events_no_mutation
before update or delete on public.marketplace_listing_events
for each row execute function public.reject_marketplace_event_mutation();

create or replace function public.enforce_marketplace_listing_hardening()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_role text;
  v_event text;
  v_reason text;
  v_material_change boolean := false;
  v_before jsonb;
begin
  v_role := public.current_user_role();

  if tg_op = 'INSERT' then
    if auth.uid() is null or new.created_by <> auth.uid() then
      raise exception 'Listing creator must match the authenticated user';
    end if;
    if new.status <> 'pending_review'
       or new.approved_by is not null
       or new.approved_at is not null
       or new.published_at is not null then
      raise exception 'New listings must start in pending_review';
    end if;
    new.created_at := clock_timestamp();
    new.updated_at := clock_timestamp();
    new.is_archived := false;
    new.archived_at := null;
    new.archived_by := null;
    new.archive_reason := null;
    new.rejection_reason := null;
    v_event := 'submitted';
  else
    if new.id is distinct from old.id
       or new.created_by is distinct from old.created_by
       or new.created_at is distinct from old.created_at then
      raise exception 'Listing identity and creator metadata are immutable';
    end if;

    if v_role not in ('admin','deputy_admin') then
      raise exception 'Only authorized marketplace staff may update listings';
    end if;

    v_material_change :=
      row(new.listing_type,new.title,new.city,new.price_text,new.contact_text,
          new.details,new.vehicle_make,new.vehicle_model,new.vehicle_year,
          new.vehicle_type,new.transmission,new.shop_category,new.shop_address)
      is distinct from
      row(old.listing_type,old.title,old.city,old.price_text,old.contact_text,
          old.details,old.vehicle_make,old.vehicle_model,old.vehicle_year,
          old.vehicle_type,old.transmission,old.shop_category,old.shop_address);

    if old.status is distinct from new.status then
      if not (
        (old.status = 'pending_review' and new.status in ('approved','rejected'))
        or (old.status = 'approved' and new.status in ('published','pending_review'))
        or (old.status = 'rejected' and new.status = 'pending_review')
        or (old.status = 'published' and new.status in ('approved','pending_review'))
      ) then
        raise exception 'Invalid marketplace listing status transition: % -> %', old.status, new.status;
      end if;
    end if;

    if v_material_change and old.status in ('approved','published')
       and new.status <> 'pending_review' then
      raise exception 'Material edits require a new review';
    end if;

    if new.status = 'approved' and old.status <> 'approved' then
      new.approved_by := auth.uid();
      new.approved_at := clock_timestamp();
      new.published_at := null;
      new.rejection_reason := null;
      v_event := 'approved';
    elsif new.status = 'rejected' and old.status <> 'rejected' then
      if nullif(btrim(new.rejection_reason), '') is null then
        raise exception 'A rejection reason is required';
      end if;
      new.approved_by := null;
      new.approved_at := null;
      new.published_at := null;
      v_event := 'rejected';
    elsif new.status = 'published' and old.status = 'approved' then
      if old.approved_by is null or old.approved_at is null then
        raise exception 'Publication requires a recorded approval';
      end if;
      new.published_at := clock_timestamp();
      v_event := 'published';
    elsif new.status = 'pending_review' and old.status <> 'pending_review' then
      new.approved_by := null;
      new.approved_at := null;
      new.published_at := null;
      new.rejection_reason := null;
      v_event := case when old.status = 'rejected' then 'resubmitted'
                      when v_material_change then 'material_edit_submitted'
                      else 'unpublished' end;
    end if;

    if new.is_archived is distinct from old.is_archived then
      if new.is_archived then
        if nullif(btrim(new.archive_reason), '') is null then
          raise exception 'An archive reason is required';
        end if;
        new.archived_at := clock_timestamp();
        new.archived_by := auth.uid();
        v_event := 'archived';
      else
        if nullif(btrim(new.archive_reason), '') is null then
          raise exception 'A restoration reason is required';
        end if;
        new.archived_at := null;
        new.archived_by := null;
        new.status := 'pending_review';
        new.approved_by := null;
        new.approved_at := null;
        new.published_at := null;
        v_event := 'restored';
      end if;
    elsif new.archived_at is distinct from old.archived_at
       or new.archived_by is distinct from old.archived_by then
      raise exception 'Archive metadata can only change through archive/restore';
    end if;

    if (new.approved_by is distinct from old.approved_by
        or new.approved_at is distinct from old.approved_at)
       and not (
         (old.status <> 'approved' and new.status = 'approved')
         or (new.status = 'pending_review' and old.status in ('approved','published','rejected'))
       ) then
      raise exception 'Approval metadata is controlled by the review transition';
    end if;
    if new.published_at is distinct from old.published_at
       and not (
         (old.status = 'approved' and new.status = 'published')
         or (new.status = 'pending_review' and old.status in ('approved','published','rejected'))
       ) then
      raise exception 'Publication timestamp is controlled by the publication transition';
    end if;
    if old.status = 'rejected' and new.status = 'rejected'
       and new.rejection_reason is distinct from old.rejection_reason then
      raise exception 'A rejection reason is immutable; resubmit the listing for a new review';
    end if;
    if new.archive_reason is distinct from old.archive_reason
       and new.is_archived is not distinct from old.is_archived then
      raise exception 'Archive reason can only change during archive or restoration';
    end if;

    new.updated_at := clock_timestamp();
    v_reason := coalesce(nullif(btrim(new.rejection_reason), ''),
                         nullif(btrim(new.archive_reason), ''));
    if v_event is null and v_material_change then
      v_event := 'material_edit_submitted';
    elsif v_event is null then
      v_event := 'listing_updated';
    end if;
  end if;

  if new.is_archived then
    new.status := case when new.status = 'published' then 'approved' else new.status end;
  end if;

  if tg_op = 'UPDATE' then
    v_before := to_jsonb(old);
  else
    v_before := null;
  end if;

  insert into public.marketplace_listing_events
    (listing_id, actor_user_id, actor_role, event_type, from_status, to_status,
     reason, details)
  values
    (new.id, auth.uid(), coalesce(v_role, 'unknown'), v_event,
     case when tg_op = 'UPDATE' then old.status else null end,
     new.status, v_reason,
     jsonb_build_object('before', v_before, 'after', to_jsonb(new)));

  return new;
end;
$$;

revoke all on function public.enforce_marketplace_listing_hardening() from public, anon, authenticated;
drop trigger if exists marketplace_review_transition_guard on public.marketplace_listings;
drop trigger if exists marketplace_listing_hardening_guard on public.marketplace_listings;
create trigger marketplace_listing_hardening_guard
before insert or update on public.marketplace_listings
for each row execute function public.enforce_marketplace_listing_hardening();

create or replace function public.enforce_marketplace_media_hardening()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_listing public.marketplace_listings%rowtype;
begin
  select * into v_listing
  from public.marketplace_listings
  where id = new.listing_id
  for key share;

  if not found or v_listing.is_archived
     or (tg_op = 'INSERT' and v_listing.status <> 'pending_review')
     or (tg_op = 'UPDATE' and v_listing.status not in ('pending_review','approved','published')) then
    raise exception 'Media changes are not allowed for this listing state';
  end if;
  if auth.uid() is null then
    raise exception 'An authenticated actor is required';
  end if;

  -- On insert, the authenticated user must be the uploader.
  -- On update, retain the original uploader; an authorized moderator may
  -- perform the audited soft-removal transition without impersonating them.
  if tg_op = 'INSERT' and new.uploaded_by <> auth.uid() then
    raise exception 'Media uploader must match the authenticated user';
  end if;

  if tg_op = 'UPDATE' then
    if old.is_removed then
      raise exception 'Removed media records are immutable';
    end if;
    if new.id is distinct from old.id
       or new.listing_id is distinct from old.listing_id
       or new.storage_path is distinct from old.storage_path
       or new.mime_type is distinct from old.mime_type
       or new.size_bytes is distinct from old.size_bytes
       or new.uploaded_by is distinct from old.uploaded_by
       or new.created_at is distinct from old.created_at then
      raise exception 'Media identity and upload metadata are immutable';
    end if;
    if new.is_removed and not old.is_removed then
      if nullif(btrim(new.removal_reason), '') is null then
        raise exception 'A media removal reason is required';
      end if;
      new.removed_at := clock_timestamp();
      new.removed_by := auth.uid();
      insert into public.marketplace_listing_events
        (listing_id, actor_user_id, actor_role, event_type, from_status, to_status, reason, details)
      values
        (new.listing_id, auth.uid(), coalesce(public.current_user_role(),'unknown'),
         'media_removed', v_listing.status, v_listing.status, new.removal_reason,
         jsonb_build_object('media_id',new.id,'storage_path',new.storage_path));
    elsif not new.is_removed and (
      new.removed_at is distinct from old.removed_at
      or new.removed_by is distinct from old.removed_by
      or new.removal_reason is distinct from old.removal_reason
    ) then
      raise exception 'Media removal metadata is controlled by the removal transition';
    end if;
  else
    new.is_removed := false;
    new.created_at := clock_timestamp();
    new.removed_at := null;
    new.removed_by := null;
    new.removal_reason := null;
    insert into public.marketplace_listing_events
      (listing_id, actor_user_id, actor_role, event_type, from_status, to_status, details)
    values
      (new.listing_id, auth.uid(), coalesce(public.current_user_role(),'unknown'),
       'media_added', v_listing.status, v_listing.status,
       jsonb_build_object('media_id',new.id,'storage_path',new.storage_path,
                          'mime_type',new.mime_type,'size_bytes',new.size_bytes));
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_marketplace_media_hardening() from public, anon, authenticated;
drop trigger if exists marketplace_media_hardening_guard on public.marketplace_listing_media;
create trigger marketplace_media_hardening_guard
before insert or update on public.marketplace_listing_media
for each row execute function public.enforce_marketplace_media_hardening();

-- Remove only the exact DELETE policies created by the prerequisite migration.
drop policy if exists marketplace_listings_admin_delete on public.marketplace_listings;
drop policy if exists marketplace_media_owner_delete on public.marketplace_listing_media;
drop policy if exists marketplace_media_admin_delete on public.marketplace_listing_media;
revoke delete on public.marketplace_listings from anon, authenticated;
revoke delete on public.marketplace_listing_media from anon, authenticated;
grant update on public.marketplace_listing_media to authenticated;

drop policy if exists marketplace_media_owner_update on public.marketplace_listing_media;
create policy marketplace_media_owner_update
on public.marketplace_listing_media for update
to authenticated
using (
  exists (
    select 1 from public.marketplace_listings l
    where l.id = listing_id and l.created_by = (select auth.uid())
      and l.status = 'pending_review' and not l.is_archived
  )
)
with check (uploaded_by = (select auth.uid()));

drop policy if exists marketplace_media_admin_update on public.marketplace_listing_media;
create policy marketplace_media_admin_update
on public.marketplace_listing_media for update
to authenticated
using (public.current_user_role() in ('admin','deputy_admin'))
with check (
  uploaded_by = (select auth.uid())
  or public.current_user_role() in ('admin','deputy_admin')
);

-- Hide soft-removed media from public metadata and Storage reads.
drop policy if exists marketplace_media_public_read on public.marketplace_listing_media;
create policy marketplace_media_public_read
on public.marketplace_listing_media for select
to anon, authenticated
using (
  not is_removed
  and exists (
    select 1 from public.marketplace_listings l
    where l.id = listing_id and l.status = 'published' and not l.is_archived
  )
);

drop policy if exists engaz_marketplace_media_object_read_public on storage.objects;
create policy engaz_marketplace_media_object_read_public
on storage.objects for select
to anon
using (
  bucket_id = 'engaz-marketplace-media'
  and exists (
    select 1
    from public.marketplace_listing_media m
    join public.marketplace_listings l on l.id = m.listing_id
    where m.storage_path = name
      and not m.is_removed
      and l.status = 'published'
      and not l.is_archived
  )
);

drop policy if exists engaz_marketplace_media_object_read_authenticated on storage.objects;
create policy engaz_marketplace_media_object_read_authenticated
on storage.objects for select
to authenticated
using (
  bucket_id = 'engaz-marketplace-media'
  and exists (
    select 1
    from public.marketplace_listing_media m
    join public.marketplace_listings l on l.id = m.listing_id
    where m.storage_path = name
      and not m.is_removed
      and (
        (l.status = 'published' and not l.is_archived)
        or l.created_by = (select auth.uid())
        or public.current_user_role() in ('admin','deputy_admin')
      )
  )
);

-- Require a metadata row before the corresponding Storage object can be uploaded.
drop policy if exists engaz_marketplace_media_object_insert on storage.objects;
create policy engaz_marketplace_media_object_insert
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'engaz-marketplace-media'
  and exists (
    select 1
    from public.marketplace_listing_media m
    join public.marketplace_listings l on l.id = m.listing_id
    where m.storage_path = name
      and m.uploaded_by = (select auth.uid())
      and m.listing_id::text = (storage.foldername(name))[1]
      and l.status = 'pending_review'
      and not l.is_archived
      and not m.is_removed
  )
);

-- Restrictive guard prevents deleting objects from this bucket even if another
-- permissive DELETE policy is later added. Other buckets are unaffected.
drop policy if exists engaz_marketplace_media_no_delete_guard on storage.objects;
create policy engaz_marketplace_media_no_delete_guard
on storage.objects as restrictive
for delete to authenticated
using (bucket_id <> 'engaz-marketplace-media');

-- Create the bucket only when absent; never silently rewrite existing settings.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('engaz-marketplace-media','engaz-marketplace-media',false,10485760,
        array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

do $$
declare
  b record;
begin
  select public, file_size_limit, allowed_mime_types
    into b
  from storage.buckets
  where id = 'engaz-marketplace-media';

  if not found then
    raise exception 'Marketplace media bucket could not be verified';
  end if;
  if b.public is distinct from false
     or b.file_size_limit is distinct from 10485760
     or b.allowed_mime_types is distinct from array['image/jpeg','image/png','image/webp']::text[] then
    raise exception 'Existing marketplace bucket settings differ; manual review is required. No settings were overwritten.';
  end if;
end
$$;

commit;
