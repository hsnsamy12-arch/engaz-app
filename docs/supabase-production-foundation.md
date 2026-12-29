# ENGAZ — Supabase Production Foundation

## Scope of this branch

This branch introduces the Supabase JavaScript dependency and a guarded client module. It does **not** yet make the application production-ready, and it does not claim that authentication, database persistence, role enforcement, or cross-device synchronization are complete.

## Configuration

Copy `.env.example` to `.env.local` for local development and provide:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Use only the project's public anon/publishable key in a browser or Android bundle. Never add a Supabase `service_role` or secret key to Vite variables, source code, GitHub artifacts, or the Android app.

GitHub Actions must receive the same two public build variables as repository/environment secrets before a configured application build is expected. Do not commit real values.

## Existing application state

The current `main.jsx` still uses browser-local storage for requests, commissions, and provider names. The role switch in the UI is a demo control, not authentication. The new client module is an integration foundation only; it is not imported by the application yet.

## Required implementation gates

1. Confirm the deployed Supabase project and inspect the live schema before writing migrations. Existing objects reported for this project include `profiles`, `provider_profiles`, `service_categories`, `service_requests`, `business_categories`, `business_listings`, `business_listing_media`, `business_listing_audit`, and `service_request_attachments`. Do not recreate or overwrite them blindly.
2. Verify `profiles.role`, allowed values, current role helper, and RLS policies against the live database. The browser must never decide or assign privileged roles.
3. Implement sign-up, sign-in, sign-out, session restoration, and password reset using Supabase Auth. Resolve authorization from the trusted profile row and enforce it again in PostgreSQL RLS.
4. Implement customer ownership rules for `service_requests`; provider access only to assigned requests; admin/deputy permissions only through verified database roles and policies.
5. Keep request attachments private. Validate file type/size and authorize upload, read, and deletion through Storage policies.
6. Migrate local records only through an explicit, user-visible migration path. Do not silently overwrite server data or treat browser storage as authoritative.
7. Add automated tests for unauthenticated access, customer isolation, provider assignment, admin/deputy permissions, attachment privacy, and two-session request synchronization.
8. Keep payments, booking availability, maps, and price quotes labelled as simulated until independently integrated and verified.

## Release gate

Do not merge this branch as a production release until the schema review, RLS tests, authentication tests, data migration review, clean install, web build, and Android build all pass. A successful APK build alone is not evidence of backend security or payment readiness.
