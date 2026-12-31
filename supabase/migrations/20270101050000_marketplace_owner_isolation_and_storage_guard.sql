-- ENGAZ marketplace owner/deputy separation and storage no-hard-delete guard.
-- Requires migrations 20261231010000 through 20261231040000.
-- Apply only to a disposable Supabase project until all JWT isolation tests pass.
begin;

create table if not exists public.engaz_primary_owner_registry (
  singleton boolean primary key default true check (singleton),
  owner_user_id uuid not null unique references auth.users(id) on delete restrict,
  registered_at timestamptz not null default clock_timestamp()
);
alter table public.engaz_primary_owner_registry enable row level security;
revoke all on public.engaz_primary_owner_registry from anon, authenticated;

create or replace function public.prevent_engaz_owner_registry_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if tg_op = 'INSERT' then
    if exists (select 1 from public.engaz_primary_owner_registry) then
      raise exception 'Primary owner identity is already registered';
    end if;
    return new;
  end if;
  raise exception 'Primary owner identity is immutable; use a separately reviewed recovery procedure';
end;
$$;
revoke all on function public.prevent_engaz_owner_registry_mutation() from public, anon, authenticated;
drop trigger if exists engaz_owner_registry_immutable on public.engaz_primary_owner_registry;
create trigger engaz_owner_registry_immutable
before insert or update or delete on public.engaz_primary_owner_registry
for each row execute function public.prevent_engaz_owner_registry_mutation();

create or replace function public.is_engaz_primary_owner()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
  select exists (
    select 1
    from public.engaz_primary_owner_registry r
    join public.profiles p on p.id = r.owner_user_id
    where r.singleton = true
      and r.owner_user_id = (select auth.uid())
      and p.role = 'admin'
  );
$$;

create or replace function public.is_engaz_marketplace_moderator()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
  select public.is_engaz_primary_owner()
      or public.current_user_role() = 'deputy_admin';
$$;

revoke all on function public.is_engaz_primary_owner() from public, anon;
revoke all on function public.is_engaz_marketplace_moderator() from public, anon;
grant execute on function public.is_engaz_primary_owner() to authenticated;
grant execute on function public.is_engaz_marketplace_moderator() to authenticated;

-- The owner registry is fail-closed: an admin profile is not an owner until
-- its exact auth.users UUID has been registered through the separate bootstrap step.
drop policy if exists marketplace_listings_admin_read on public.marketplace_listings;
create policy marketplace_listings_admin_read
on public.marketplace_listings for select to authenticated
using (public.is_engaz_marketplace_moderator());

drop policy if exists marketplace_listings_admin_update on public.marketplace_listings;
create policy marketplace_listings_admin_update
on public.marketplace_listings for update to authenticated
using (public.is_engaz_marketplace_moderator())
with check (public.is_engaz_marketplace_moderator());

drop policy if exists marketplace_media_admin_read on public.marketplace_listing_media;
create policy marketplace_media_admin_read
on public.marketplace_listing_media for select to authenticated
using (public.is_engaz_marketplace_moderator());

drop policy if exists marketplace_media_admin_insert on public.marketplace_listing_media;
create policy marketplace_media_admin_insert
on public.marketplace_listing_media for insert to authenticated
with check (
  public.is_engaz_marketplace_moderator()
  and uploaded_by = (select auth.uid())
);

drop policy if exists marketplace_media_admin_update on public.marketplace_listing_media;
create policy marketplace_media_admin_update
on public.marketplace_listing_media for update to authenticated
using (public.is_engaz_marketplace_moderator())
with check (
  uploaded_by = (select auth.uid())
  or public.is_engaz_marketplace_moderator()
);

drop policy if exists marketplace_listing_events_admin_read on public.marketplace_listing_events;
create policy marketplace_listing_events_admin_read
on public.marketplace_listing_events for select to authenticated
using (public.is_engaz_marketplace_moderator());

drop policy if exists marketplace_contacts_staff_read on public.marketplace_listing_contacts;
create policy marketplace_contacts_staff_read
on public.marketplace_listing_contacts for select to authenticated
using (public.is_engaz_marketplace_moderator());

-- Deputy may moderate status/archive transitions, but cannot rewrite listing
-- content, creator identity, or private contact fields. The primary owner can.
create or replace function public.enforce_engaz_deputy_listing_scope()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if not public.is_engaz_marketplace_moderator() then
    raise exception 'Marketplace moderation permission required';
  end if;

  if not public.is_engaz_primary_owner() then
    if row(
      new.listing_type,new.title,new.city,new.price_text,new.contact_text,
      new.details,new.vehicle_make,new.vehicle_model,new.vehicle_year,
      new.vehicle_type,new.transmission,new.shop_category,new.shop_address,
      new.created_by,new.created_at
    ) is distinct from row(
      old.listing_type,old.title,old.city,old.price_text,old.contact_text,
      old.details,old.vehicle_make,old.vehicle_model,old.vehicle_year,
      old.vehicle_type,old.transmission,old.shop_category,old.shop_address,
      old.created_by,old.created_at
    ) then
      raise exception 'Deputy may moderate listings but cannot edit listing content or ownership';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_engaz_deputy_listing_scope() from public, anon, authenticated;
drop trigger if exists zz_engaz_deputy_listing_scope on public.marketplace_listings;
create trigger zz_engaz_deputy_listing_scope
before update on public.marketplace_listings
for each row execute function public.enforce_engaz_deputy_listing_scope();

-- Storage policies must use the same owner/deputy capability check as table RLS.
-- A legacy admin profile not registered as the primary owner receives no staff access.
drop policy if exists engaz_marketplace_media_object_read_authenticated on storage.objects;
create policy engaz_marketplace_media_object_read_authenticated
on storage.objects for select to authenticated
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
        or public.is_engaz_marketplace_moderator()
      )
  )
);

drop policy if exists engaz_marketplace_media_object_insert on storage.objects;
create policy engaz_marketplace_media_object_insert
on storage.objects for insert to authenticated
with check (
  bucket_id = 'engaz-marketplace-media'
  and exists (
    select 1
    from public.marketplace_listings l
    where l.id::text = (storage.foldername(name))[1]
      and (
        (l.created_by = (select auth.uid()) and l.status = 'pending_review' and not l.is_archived)
        or public.is_engaz_marketplace_moderator()
      )
  )
);

-- No authenticated/anonymous actor may hard-delete marketplace Storage objects,
-- even if another permissive DELETE policy is added later.
drop policy if exists engaz_marketplace_media_no_delete_guard on storage.objects;
create policy engaz_marketplace_media_no_delete_guard
on storage.objects as restrictive for delete
to anon, authenticated
using (false)
with check (false);

revoke delete on public.marketplace_listings from anon, authenticated;
revoke delete on public.marketplace_listing_media from anon, authenticated;
revoke delete on public.marketplace_listing_events from anon, authenticated;
revoke update, delete on public.marketplace_listing_contacts from anon, authenticated;

commit;
