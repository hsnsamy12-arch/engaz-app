-- ENGAZ marketplace hardening structural smoke tests.
-- Run only after the base and hardening migrations on a disposable Supabase project.
-- Read-only checks; this script does not insert or modify application data.
do $$
declare
  v_count integer;
  v_public boolean;
  v_limit bigint;
  v_mimes text[];
begin
  if to_regclass('public.marketplace_listing_events') is null then
    raise exception 'FAIL: append-only event table missing';
  end if;

  select count(*) into v_count
  from pg_trigger
  where tgrelid = 'public.marketplace_listings'::regclass
    and tgname = 'marketplace_listing_hardening_guard'
    and not tgisinternal;
  if v_count <> 1 then raise exception 'FAIL: listing INSERT/UPDATE guard missing'; end if;

  select count(*) into v_count
  from pg_trigger
  where tgrelid = 'public.marketplace_listing_events'::regclass
    and tgname = 'marketplace_listing_events_no_mutation'
    and not tgisinternal;
  if v_count <> 1 then raise exception 'FAIL: append-only audit guard missing'; end if;

  if position('tg_op = ''INSERT'' and new.uploaded_by <> auth.uid()' in
       pg_get_functiondef('public.enforce_marketplace_media_hardening()'::regprocedure)) = 0 then
    raise exception 'FAIL: media INSERT uploader binding is missing';
  end if;
  if position('auth.uid() is null or new.uploaded_by <> auth.uid()' in
       pg_get_functiondef('public.enforce_marketplace_media_hardening()'::regprocedure)) > 0 then
    raise exception 'FAIL: media UPDATE still incorrectly requires moderator to be original uploader';
  end if;

  if has_table_privilege('authenticated','public.marketplace_listings','DELETE') then
    raise exception 'FAIL: authenticated retains listing DELETE privilege';
  end if;
  if has_table_privilege('authenticated','public.marketplace_listing_media','DELETE') then
    raise exception 'FAIL: authenticated retains media metadata DELETE privilege';
  end if;

  select count(*) into v_count
  from pg_policies
  where schemaname='public'
    and tablename='marketplace_listing_events'
    and policyname='marketplace_listing_events_admin_read';
  if v_count <> 1 then raise exception 'FAIL: audit read policy missing'; end if;

  select public, file_size_limit, allowed_mime_types
    into v_public, v_limit, v_mimes
  from storage.buckets where id='engaz-marketplace-media';
  if not found or v_public is distinct from false
     or v_limit is distinct from 10485760
     or v_mimes is distinct from array['image/jpeg','image/png','image/webp']::text[] then
    raise exception 'FAIL: private bucket configuration mismatch';
  end if;

  select count(*) into v_count
  from pg_policies
  where schemaname='storage'
    and tablename='objects'
    and policyname='engaz_marketplace_media_no_delete_guard'
    and permissive='RESTRICTIVE';
  if v_count <> 1 then raise exception 'FAIL: restrictive object-delete guard missing'; end if;

  select count(*) into v_count
  from pg_policies
  where schemaname='storage'
    and tablename='objects'
    and policyname in (
      'engaz_marketplace_media_object_read_public',
      'engaz_marketplace_media_object_read_authenticated',
      'engaz_marketplace_media_object_insert'
    );
  if v_count <> 3 then raise exception 'FAIL: marketplace object read/insert policies missing'; end if;

  if to_regclass('public.engaz_primary_owner_registry') is null
     or to_regprocedure('public.is_engaz_primary_owner()') is null
     or to_regprocedure('public.is_engaz_marketplace_moderator()') is null then
    raise exception 'FAIL: primary-owner registry or capability helpers missing';
  end if;

  select count(*) into v_count
  from pg_policies
  where schemaname='storage'
    and tablename='objects'
    and policyname='engaz_marketplace_media_no_delete_guard'
    and permissive='RESTRICTIVE'
    and cmd='DELETE'
    and position('false' in lower(coalesce(qual,''))) > 0;
  if v_count <> 1 then raise exception 'FAIL: restrictive Storage hard-delete guard missing'; end if;

  if has_table_privilege('authenticated','public.marketplace_listing_events','DELETE')
     or has_table_privilege('authenticated','public.marketplace_listing_contacts','DELETE')
     or has_table_privilege('authenticated','public.marketplace_listing_contacts','UPDATE') then
    raise exception 'FAIL: authenticated retains immutable audit/contact mutation privileges';
  end if;

  raise notice 'PASS: marketplace hardening structural smoke tests';
end
$$;
