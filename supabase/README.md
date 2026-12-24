# Supabase setup for ENGAZ (review draft)

This folder contains a **prepared migration only**. Nothing in this folder has been
applied to the live Supabase project.

## Environment

1. Copy `.env.example` to `.env.local`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from Supabase Project Settings.
3. Put them in the local `.env.local` file or the hosting provider's build environment.
4. Never put a `service_role` key or database password in a browser app or GitHub.
5. `.env.local` is excluded by `.gitignore`; only `.env.example` is tracked.

## Schema assumptions

The migration extends the existing project tables described in the project notes:
`profiles`, `provider_profiles`, `service_categories`, and `service_requests`.
It expects the existing `public.current_user_role()` helper and existing ownership
policies to remain in place. Review the actual live schema and policies before applying.

## Security behavior

- New Auth users receive a `customer` profile regardless of client-supplied role metadata.
- Provider applications remain pending until an authenticated admin reviews them.
- The approved provider directory is readable, while applicant profile data remains private.
- Admin review policies check the protected `profiles.role` value on the server.
- The UI's current role switch is a prototype only and is **not** authentication or
  authorization. Do not use it for production admin/provider access.

## Not yet connected

The provider registration screen now uses Supabase Auth REST endpoints and inserts into
`provider_profiles`; the public service directory reads only from
`engaz_approved_providers`. No Supabase SDK dependency is required for this REST client.
Customer requests, commissions, payments, and the administrative review screen remain
local-only and are not yet synchronized. The app must be built with the two Vite
environment variables below. Provider approval is restricted to the
`engaz_review_provider_application` RPC and must be connected to a protected admin UI
before production use. Preserve the existing localStorage keys during future migration.

## Intercity bus trips (prepared, not live)

The review-only migration `202612240002_engaz_bus_trips.sql` defines a shared
bus-trip table for departures from Ad Damer and Atbara, approved public listings,
pending submissions, and an admin/deputy-admin review RPC. It does not create ticket
reservations, lock seats, or guarantee availability. The RPC checks the server-side
profile role; client-side role switching is not authorization.

The REST client exposes helpers for listing approved trips, submitting a pending trip,
and loading/reviewing pending trips. The current bus UI still uses device-local storage
until the owner approves the database migration and a real authenticated admin/provider
workflow is implemented and tested. Do not apply this migration before reviewing the
existing base migration and the live Supabase policies.

The same bus migration also creates private customer booking-request records.
Customers can submit a request only for an approved trip and can read only their own
requests; admins/deputy admins can review pending requests through a protected RPC.
The states `contacted` and `confirmed` are administrative follow-up states only:
`confirmed` must be used only after the operator confirms availability. The schema
does not issue tickets, reserve seats, process payments, or guarantee a booking.

## Receiving accounts and transfer review (prepared, not live)

The review-only migration `202612240003_engaz_payment_accounts.sql` adds:
- Multiple receiving accounts, with bank, account-holder, account number, branch,
  currency, and an active/inactive switch.
- Active account details readable only by authenticated customers; administrators
  and deputy administrators can read all accounts. Anonymous users and providers
  have no account-read policy.
- Server-side admin/deputy-admin RPCs to add accounts and activate/deactivate them.
  Account rows are not directly insertable, editable, or deletable by browser clients.
- Customer transfer notifications with amount, sender name, transfer reference,
  and a pending/verified/rejected review state. Customers can read only their own
  submissions; administrators/deputies can review all submissions through a protected RPC.

The REST client helpers are present in `supabaseClient.js`. The app now includes an
administrative sign-in screen that checks the authenticated user's `profiles.role` on the
server, plus an account-management screen that calls the protected add/activate RPCs.
These screens remain unavailable until the migration is applied and Supabase environment
variables are configured. No real account number is stored in the repository. No payment
has been collected, and this migration has not been applied to Supabase. The legacy
prototype role switch must not be used to authorize payment-account management or mark
transfers verified. Transfer-reference entry is supported by this first schema; private
image/file proof upload and reconciliation against the bank are not implemented.
A submitted transfer is only a notification, not proof of receipt. Mark it verified only
after independently confirming the funds reached the intended account.
