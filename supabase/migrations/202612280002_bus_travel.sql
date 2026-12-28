-- ENGAZ intercity bus trips: shared data model and server-side review.
-- REVIEW ONLY. Do not apply until the owner approves and the base migration
-- is corrected, reviewed against the live schema, and applied.

begin;
create table if not exists public.engaz_bus_trips (
  id uuid primary key default gen_random_uuid(),
  company_name text not null check (length(trim(company_name)) between 2 and 120),
  departure_city text not null check (departure_city in ('الدامر', 'عطبرة')),
  destination_city text not null check (length(trim(destination_city)) between 2 and 120),
  travel_date date,
  departure_time time,
  ticket_price numeric(12,2) check (ticket_price is null or ticket_price >= 0),
  currency text not null default 'SDG' check (currency = 'SDG'),
  office_phone text,
  advertised_seats integer check (advertised_seats is null or advertised_seats >= 0),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  submitted_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint engaz_bus_trip_review_fields check (
    (status = 'pending' and reviewed_by is null and reviewed_at is null)
    or (status in ('approved', 'rejected') and reviewed_by is not null and reviewed_at is not null)
  )
);
create index if not exists engaz_bus_trips_public_search_idx
  on public.engaz_bus_trips (departure_city, destination_city, travel_date)
  where status = 'approved';
create index if not exists engaz_bus_trips_submitter_idx
  on public.engaz_bus_trips (submitted_by, created_at desc);
alter table public.engaz_bus_trips enable row level security;
revoke all on public.engaz_bus_trips from anon, authenticated;
grant select on public.engaz_bus_trips to anon, authenticated;
grant insert (company_name, departure_city, destination_city, travel_date,
  departure_time, ticket_price, office_phone, advertised_seats)
  on public.engaz_bus_trips to authenticated;
drop policy if exists engaz_bus_trips_read_approved on public.engaz_bus_trips;
create policy engaz_bus_trips_read_approved on public.engaz_bus_trips
  for select to anon, authenticated using (status = 'approved');
drop policy if exists engaz_bus_trips_submit_pending on public.engaz_bus_trips;
create policy engaz_bus_trips_submit_pending on public.engaz_bus_trips
  for insert to authenticated with check (
    auth.uid() is not null and submitted_by = auth.uid()
    and status = 'pending' and reviewed_by is null and reviewed_at is null
  );
drop policy if exists engaz_bus_trips_admin_read_all on public.engaz_bus_trips;
create policy engaz_bus_trips_admin_read_all on public.engaz_bus_trips
  for select to authenticated
  using ((select public.current_user_role()) in ('admin', 'deputy_admin'));
create or replace function public.engaz_review_bus_trip(p_trip_id uuid, p_decision text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null
     or (select public.current_user_role()) not in ('admin', 'deputy_admin') then
    raise exception 'Not authorized';
  end if;
  if p_decision not in ('approved', 'rejected') then raise exception 'Invalid decision'; end if;
  update public.engaz_bus_trips
     set status = p_decision, reviewed_by = auth.uid(),
         reviewed_at = now(), updated_at = now()
   where id = p_trip_id and status = 'pending';
  if not found then raise exception 'Trip not found or already reviewed'; end if;
end;
$$;
revoke all on function public.engaz_review_bus_trip(uuid, text) from public, anon;
grant execute on function public.engaz_review_bus_trip(uuid, text) to authenticated;

-- Booking requests are requests for manual follow-up, not ticket issuance or
-- automatic seat allocation. A company must confirm availability separately.
create table if not exists public.engaz_bus_booking_requests (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.engaz_bus_trips(id) on delete restrict,
  customer_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  customer_name text not null check (length(trim(customer_name)) between 2 and 120),
  contact_phone text not null check (length(trim(contact_phone)) between 6 and 32),
  passengers integer not null default 1 check (passengers between 1 and 8),
  customer_note text,
  status text not null default 'pending'
    check (status in ('pending', 'contacted', 'confirmed', 'rejected')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint engaz_bus_booking_review_fields check (
    (status = 'pending' and reviewed_by is null and reviewed_at is null)
    or (status <> 'pending' and reviewed_by is not null and reviewed_at is not null)
  )
);

create index if not exists engaz_bus_booking_customer_idx
  on public.engaz_bus_booking_requests (customer_id, created_at desc);
create index if not exists engaz_bus_booking_trip_idx
  on public.engaz_bus_booking_requests (trip_id, status);

alter table public.engaz_bus_booking_requests enable row level security;
revoke all on public.engaz_bus_booking_requests from anon, authenticated;
grant select on public.engaz_bus_booking_requests to authenticated;
grant insert (trip_id, customer_name, contact_phone, passengers, customer_note)
  on public.engaz_bus_booking_requests to authenticated;

drop policy if exists engaz_bus_booking_read_own on public.engaz_bus_booking_requests;
create policy engaz_bus_booking_read_own
on public.engaz_bus_booking_requests for select to authenticated
using (customer_id = auth.uid());

drop policy if exists engaz_bus_booking_admin_read on public.engaz_bus_booking_requests;
create policy engaz_bus_booking_admin_read
on public.engaz_bus_booking_requests for select to authenticated
using ((select public.current_user_role()) in ('admin', 'deputy_admin'));

drop policy if exists engaz_bus_booking_insert_own_approved_trip on public.engaz_bus_booking_requests;
create policy engaz_bus_booking_insert_own_approved_trip
on public.engaz_bus_booking_requests for insert to authenticated
with check (
  auth.uid() is not null
  and customer_id = auth.uid()
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
  and exists (
    select 1 from public.engaz_bus_trips t
    where t.id = trip_id and t.status = 'approved'
  )
);

create or replace function public.engaz_review_bus_booking(
  p_booking_id uuid,
  p_decision text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null
     or (select public.current_user_role()) not in ('admin', 'deputy_admin') then
    raise exception 'Not authorized';
  end if;
  if p_decision not in ('contacted', 'confirmed', 'rejected') then
    raise exception 'Invalid decision';
  end if;
  update public.engaz_bus_booking_requests
     set status = p_decision,
         reviewed_by = auth.uid(),
         reviewed_at = now(),
         updated_at = now()
   where id = p_booking_id and status in ('pending', 'contacted');
  if not found then
    raise exception 'Booking request not found or already reviewed';
  end if;
end;
$$;

revoke all on function public.engaz_review_bus_booking(uuid, text) from public, anon;
grant execute on function public.engaz_review_bus_booking(uuid, text) to authenticated;

commit;
