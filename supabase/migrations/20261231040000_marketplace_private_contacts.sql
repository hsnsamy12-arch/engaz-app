-- ENGAZ marketplace: isolate contact details from public listing records.
-- Requires the marketplace base and hardening migrations.
-- Apply to a disposable Supabase project for verification before production approval.

begin;

do $$
begin
  if to_regclass('public.marketplace_listings') is null then
    raise exception 'Marketplace base schema is missing';
  end if;
  if to_regprocedure('public.current_user_role()') is null then
    raise exception 'Required role helper public.current_user_role() is missing';
  end if;
end
$$;

create table if not exists public.marketplace_listing_contacts (
  listing_id uuid primary key
    references public.marketplace_listings(id) on delete restrict,
  contact_text text not null
    check (char_length(btrim(contact_text)) > 0),
  created_by uuid not null
    references auth.users(id) on delete restrict,
  created_at timestamptz not null default clock_timestamp()
);

alter table public.marketplace_listing_contacts enable row level security;
revoke all on public.marketplace_listing_contacts from anon, authenticated;
grant select, insert on public.marketplace_listing_contacts to authenticated;

drop policy if exists marketplace_contacts_owner_read on public.marketplace_listing_contacts;
create policy marketplace_contacts_owner_read
on public.marketplace_listing_contacts for select
to authenticated
using (created_by = (select auth.uid()));

drop policy if exists marketplace_contacts_staff_read on public.marketplace_listing_contacts;
create policy marketplace_contacts_staff_read
on public.marketplace_listing_contacts for select
to authenticated
using (public.current_user_role() in ('admin','deputy_admin'));

drop policy if exists marketplace_contacts_owner_insert on public.marketplace_listing_contacts;
create policy marketplace_contacts_owner_insert
on public.marketplace_listing_contacts for insert
to authenticated
with check (
  created_by = (select auth.uid())
  and exists (
    select 1 from public.marketplace_listings l
    where l.id = listing_id
      and l.created_by = (select auth.uid())
      and l.status = 'pending_review'
      and not l.is_archived
  )
);

-- Move any existing contact values into the restricted table before clearing
-- the legacy column. No contact value remains on the publicly readable row.
insert into public.marketplace_listing_contacts (listing_id, contact_text, created_by)
select id, btrim(contact_text), created_by
from public.marketplace_listings
where nullif(btrim(contact_text), '') is not null
on conflict (listing_id) do nothing;

-- The existing hardening trigger treats every listing update as a staff
-- action. During this schema migration, temporarily disable only that trigger
-- for the one-time legacy-column cleanup; the transaction restores it before
-- commit, and the dedicated contact-column guard is installed immediately after.
alter table public.marketplace_listings
  disable trigger marketplace_listing_hardening_guard;

update public.marketplace_listings
set contact_text = null
where contact_text is not null;

alter table public.marketplace_listings
  enable trigger marketplace_listing_hardening_guard;

-- Prevent future clients from placing private contact data back on public rows.
create or replace function public.prevent_marketplace_public_contact()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if new.contact_text is not null then
    raise exception 'Contact details must be stored in marketplace_listing_contacts';
  end if;
  return new;
end;
$$;

revoke all on function public.prevent_marketplace_public_contact() from public, anon, authenticated;
drop trigger if exists marketplace_public_contact_guard on public.marketplace_listings;
create trigger marketplace_public_contact_guard
before insert or update of contact_text on public.marketplace_listings
for each row execute function public.prevent_marketplace_public_contact();

-- Contact records are retained for audit/privacy; no client mutation or deletion.
create or replace function public.reject_marketplace_contact_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  raise exception 'Marketplace contact records are immutable';
end;
$$;

revoke all on function public.reject_marketplace_contact_mutation() from public, anon, authenticated;
drop trigger if exists marketplace_contacts_no_mutation on public.marketplace_listing_contacts;
create trigger marketplace_contacts_no_mutation
before update or delete on public.marketplace_listing_contacts
for each row execute function public.reject_marketplace_contact_mutation();

commit;
