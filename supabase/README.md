# Supabase setup for ENGAZ (review draft)

This folder contains a **prepared migration only**. Nothing in this folder has been
applied to the live Supabase project.

## Environment

1. Copy `.env.example` to `.env.local`.
2. Set the project URL and the publishable/anon key from Supabase Project Settings.
3. Never put a `service_role` key or database password in a browser app or GitHub.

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

The current React screens still use localStorage. This migration alone does not make
the UI synchronize with Supabase. The next implementation step is to add the Supabase
JavaScript SDK with a matching lockfile, implement Auth/session handling, then replace
local-only provider/request operations with authenticated database calls and tests.
Preserve the existing localStorage keys during any migration.
