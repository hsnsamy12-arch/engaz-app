# ENGAZ integration status — 2026-12-28

## What this branch adds
- Supabase JavaScript SDK modules for provider applications and approval review.
- Supabase JavaScript SDK modules for bus trips, booking requests, and administrative review.
- Supabase JavaScript SDK modules for receiving accounts and transfer-notification review.
- React screens wired to the SDK for provider application/review, bus travel/bookings, receiving accounts, and transfer notifications.
- A server-side commission update RPC that permits edits only before the first payment, with row locking to serialize edits against payment insertion.
- Four database migration drafts copied from the provider-registration feature branch and renamed in chronological order.

## Important integration boundary
The new provider, bus-travel, and payment modules are connected to React navigation/forms in `main.jsx`. The existing authenticated request and attachment flows remain sourced from `feat/email-auth-recovery`.

## Database safety
The SQL files are review drafts only. Do not run them against the live Supabase project until:
1. The live `provider_profiles`, `profiles`, and `service_requests` schema and existing RLS policies are inspected.
2. Provider self-insert/update policies are verified to prevent a customer from setting `approval_status='approved'`.
3. The migration is tested on a non-production Supabase project.
4. A separate explicit approval is received for the production database change.

## Payment handling
A transfer notification is not proof of funds received. Only an administrator's server-side review may mark a submission verified. The app must not automatically mark a transfer as paid.

## Not completed by this branch
- End-to-end Supabase tests against the live project.
- APK build, production migration, merge to `main`, or deployment.
