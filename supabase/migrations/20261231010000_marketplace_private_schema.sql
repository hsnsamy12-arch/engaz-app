-- ENGAZ Marketplace: private listings and media
-- Additive migration. Does not alter existing request, commission, provider, profile,
-- or business-listing tables/policies.
-- Apply only to the intended Supabase project after reviewing the target project ID.

begin;

create table if not exists public.marketplace_listings (
  id uuid primary key default gen_random_uuid(),
  listing_type text not null check (listing_type in ('vehicle','shop')),
  title text not null check (char_length(btrim(title)) between 2 and 120),
  city text not null check (char_length(btrim(city)) between 2 and 80),
  price_text text,
  contact_text text,
  details text not null check (char_length(btrim(details)) between 2 and 3000),
  vehicle_make text,
  vehicle_model text,
  vehicle_year integer check (vehicle_year between 1950 and 2100),
  vehicle_type text,
  transmission text,
  shop_category text,
  shop_address text,
  status text not null default 'pending_review'
    check (status in ('pending_review','approved','rejected','published')),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  approved_by uuid references auth.users(id) on delete restrict,
  approved_at timestamptz,
  published_at timestamptz,
  constraint marketplace_listing_type_fields check (
    (listing_type = 'vehicle'
      and nullif(btrim(vehicle_make),'') is not null
      and nullif(btrim(vehicle_model),'') is not null
      and vehicle_year is not null
      and shop_category is null)
    or
    (listing_type = 'shop'
      and nullif(btrim(shop_category),'') is not null
      and vehicle_make is null
      and vehicle_model is null
      and vehicle_year is null)
  ),
  constraint marketplace_approved_requires_approval check (
    status <> 'approved' or (approved_by is not null and approved_at is not null)
  ),
  constraint marketplace_published_requires_approval check (
    status <> 'published'
    or (approved_by is not null and approved_at is not null and published_at is not null)
  )
);


-- Approval and publication are deliberately separate transitions.
-- A pending listing cannot jump directly to published, even in an admin update.
create or replace function public.enforce_marketplace_review_transition()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  new.updated_at := now();

  if new.status = 'approved' then
    new.approved_by := coalesce(new.approved_by, auth.uid());
    new.approved_at := coalesce(new.approved_at, now());
  elsif new.status = 'published' then
    if tg_op = 'UPDATE' and old.status <> 'approved' then
      raise exception 'A listing must be approved in a separate step before publication';
    end if;
    new.published_at := coalesce(new.published_at, now());
  end if;

  return new;
end;
$$;

drop trigger if exists marketplace_review_transition_guard on public.marketplace_listings;
create trigger marketplace_review_transition_guard
before update on public.marketplace_listings
for each row execute function public.enforce_marketplace_review_transition();

create index if not exists marketplace_listings_owner_idx
  on public.marketplace_listings(created_by, created_at desc);
create index if not exists marketplace_listings_public_idx
  on public.marketplace_listings(listing_type, city, created_at desc)
  where status = 'published';
create index if not exists marketplace_listings_review_idx
  on public.marketplace_listings(status, created_at asc);

create table if not exists public.marketplace_listing_media (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.marketplace_listings(id) on delete cascade,
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp')),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint marketplace_media_path_matches_listing
    check (storage_path like listing_id::text || '/%')
);

create index if not exists marketplace_listing_media_listing_idx
  on public.marketplace_listing_media(listing_id, created_at);

alter table public.marketplace_listings enable row level security;
alter table public.marketplace_listing_media enable row level security;

grant select on public.marketplace_listings to anon, authenticated;
grant insert, update, delete on public.marketplace_listings to authenticated;
grant select on public.marketplace_listing_media to anon, authenticated;
grant insert, delete on public.marketplace_listing_media to authenticated;

-- Public visitors see published listings only.
drop policy if exists marketplace_listings_public_read on public.marketplace_listings;
create policy marketplace_listings_public_read
on public.marketplace_listings for select
to anon, authenticated
using (status = 'published');

-- Owners can see their own submissions while they are not public.
drop policy if exists marketplace_listings_owner_read on public.marketplace_listings;
create policy marketplace_listings_owner_read
on public.marketplace_listings for select
to authenticated
using (created_by = (select auth.uid()));

-- Customers can submit only their own items, initially pending review.
drop policy if exists marketplace_listings_owner_insert on public.marketplace_listings;
create policy marketplace_listings_owner_insert
on public.marketplace_listings for insert
to authenticated
with check (
  created_by = (select auth.uid())
  and status = 'pending_review'
  and approved_by is null
  and approved_at is null
  and published_at is null
);

-- Existing role helper is reused; no role or profile records are changed.
drop policy if exists marketplace_listings_admin_read on public.marketplace_listings;
create policy marketplace_listings_admin_read
on public.marketplace_listings for select
to authenticated
using (public.current_user_role() in ('admin','deputy_admin'));

drop policy if exists marketplace_listings_admin_update on public.marketplace_listings;
create policy marketplace_listings_admin_update
on public.marketplace_listings for update
to authenticated
using (public.current_user_role() in ('admin','deputy_admin'))
with check (public.current_user_role() in ('admin','deputy_admin'));

drop policy if exists marketplace_listings_admin_delete on public.marketplace_listings;
create policy marketplace_listings_admin_delete
on public.marketplace_listings for delete
to authenticated
using (public.current_user_role() in ('admin','deputy_admin'));

-- Media metadata follows the visibility of its parent listing.
drop policy if exists marketplace_media_public_read on public.marketplace_listing_media;
create policy marketplace_media_public_read
on public.marketplace_listing_media for select
to anon, authenticated
using (
  exists (
    select 1 from public.marketplace_listings l
    where l.id = listing_id and l.status = 'published'
  )
);

drop policy if exists marketplace_media_owner_read on public.marketplace_listing_media;
create policy marketplace_media_owner_read
on public.marketplace_listing_media for select
to authenticated
using (
  exists (
    select 1 from public.marketplace_listings l
    where l.id = listing_id and l.created_by = (select auth.uid())
  )
);

drop policy if exists marketplace_media_admin_read on public.marketplace_listing_media;
create policy marketplace_media_admin_read
on public.marketplace_listing_media for select
to authenticated
using (public.current_user_role() in ('admin','deputy_admin'));

drop policy if exists marketplace_media_owner_insert on public.marketplace_listing_media;
create policy marketplace_media_owner_insert
on public.marketplace_listing_media for insert
to authenticated
with check (
  uploaded_by = (select auth.uid())
  and exists (
    select 1 from public.marketplace_listings l
    where l.id = listing_id
      and l.created_by = (select auth.uid())
      and l.status = 'pending_review'
  )
);

drop policy if exists marketplace_media_admin_insert on public.marketplace_listing_media;
create policy marketplace_media_admin_insert
on public.marketplace_listing_media for insert
to authenticated
with check (
  public.current_user_role() in ('admin','deputy_admin')
  and uploaded_by = (select auth.uid())
);

drop policy if exists marketplace_media_owner_delete on public.marketplace_listing_media;
create policy marketplace_media_owner_delete
on public.marketplace_listing_media for delete
to authenticated
using (
  exists (
    select 1 from public.marketplace_listings l
    where l.id = listing_id
      and l.created_by = (select auth.uid())
      and l.status = 'pending_review'
  )
);

drop policy if exists marketplace_media_admin_delete on public.marketplace_listing_media;
create policy marketplace_media_admin_delete
on public.marketplace_listing_media for delete
to authenticated
using (public.current_user_role() in ('admin','deputy_admin'));

-- Private bucket: images only, maximum 10 MiB per file.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'engaz-marketplace-media',
  'engaz-marketplace-media',
  false,
  10485760,
  array['image/jpeg','image/png','image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Object paths must begin with the listing UUID: <listing-uuid>/<file-name>.
drop policy if exists engaz_marketplace_media_object_read on storage.objects;
drop policy if exists engaz_marketplace_media_object_read_public on storage.objects;
drop policy if exists engaz_marketplace_media_object_read_authenticated on storage.objects;

-- Anonymous access is deliberately limited to images of published listings.
create policy engaz_marketplace_media_object_read_public
on storage.objects for select
to anon
using (
  bucket_id = 'engaz-marketplace-media'
  and exists (
    select 1 from public.marketplace_listings l
    where l.id::text = split_part(name, '/', 1)
      and l.status = 'published'
  )
);

-- Authenticated owners and approved staff can access private review images.
create policy engaz_marketplace_media_object_read_authenticated
on storage.objects for select
to authenticated
using (
  bucket_id = 'engaz-marketplace-media'
  and exists (
    select 1 from public.marketplace_listings l
    where l.id::text = split_part(name, '/', 1)
      and (
        l.status = 'published'
        or l.created_by = (select auth.uid())
        or public.current_user_role() in ('admin','deputy_admin')
      )
  )
);

drop policy if exists engaz_marketplace_media_object_insert on storage.objects;
create policy engaz_marketplace_media_object_insert
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'engaz-marketplace-media'
  and (storage.foldername(name))[1] is not null
  and exists (
    select 1 from public.marketplace_listings l
    where l.id::text = (storage.foldername(name))[1]
      and (
        (l.created_by = (select auth.uid()) and l.status = 'pending_review')
        or public.current_user_role() in ('admin','deputy_admin')
      )
  )
);

drop policy if exists engaz_marketplace_media_object_delete on storage.objects;
create policy engaz_marketplace_media_object_delete
on storage.objects for delete
to authenticated
using (
  bucket_id = 'engaz-marketplace-media'
  and exists (
    select 1 from public.marketplace_listings l
    where l.id::text = (storage.foldername(name))[1]
      and (
        (l.created_by = (select auth.uid()) and l.status = 'pending_review')
        or public.current_user_role() in ('admin','deputy_admin')
      )
  )
);

commit;
