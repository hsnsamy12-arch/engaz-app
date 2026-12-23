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
