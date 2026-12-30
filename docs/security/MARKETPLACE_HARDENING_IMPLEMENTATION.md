# Marketplace hardening implementation status

This branch contains a proposed companion migration and a read-only structural smoke test.

## Files
- `supabase/migrations/20261231020000_marketplace_audit_immutable_controls.sql`
- `supabase/tests/marketplace_hardening_smoke.sql`

## Prerequisite
Apply the existing base migration `20261231010000_marketplace_private_schema.sql` first in a disposable Supabase project. The companion migration is additive and deliberately fails if required base objects are absent.

## Important limitations requiring review
- The current application role helper groups `admin` and `deputy_admin`; this migration cannot safely identify the primary owner account. A protected owner identity source and separate permission model must be designed after inspecting the actual production profiles/auth mapping. No owner UUID is guessed or embedded.
- The base migration's bucket upsert can already alter an existing bucket if that base migration is applied. This companion migration does not repeat that behavior and stops on a bucket configuration mismatch, but the base migration should be corrected before first application.
- The existing base migration grants staff direct listing updates. This companion trigger constrains transitions and immutable fields, but a future RPC-only design is preferable to direct status updates.
- The upload workflow must create the matching `marketplace_listing_media` metadata row before uploading the object; update the client flow accordingly.
- Structural smoke tests do not replace role-based integration tests. Test anon, customer A, customer B, provider, deputy, and primary owner using real JWT claims in a disposable project.
- Media soft-removal retains metadata and audit history. Object cleanup must be a separately authorized retention process, not an application delete.
- This migration is not applied to production and is not a security certification.

## Release gate
Do not apply to production, merge, or publish until the disposable-project migration, role matrix, regression suite, storage upload/read tests, and owner/deputy privilege tests all pass and the exact production change is explicitly approved.
