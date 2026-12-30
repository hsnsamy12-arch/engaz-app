# ENGAZ Marketplace — Supabase Auth setup

This integration uses Supabase Auth and the existing private marketplace tables. It does not apply migrations, change database roles, or publish listings.

## Required build variables

Set these variables in the deployment/build environment:

- `VITE_SUPABASE_URL`: the project's HTTPS URL.
- `VITE_SUPABASE_ANON_KEY`: the project's publishable/anon key.

For GitHub Actions, add them as repository or environment **Secrets**, then expose them only to the web build step as environment variables. The values are public-client configuration; never add a `service_role` key to Vite variables, source files, artifacts, or the browser.

## Auth configuration

In Supabase Dashboard → Authentication → Providers → Email:

1. Enable Email provider.
2. Keep email confirmation enabled for production.
3. Configure the allowed Site URL and Redirect URLs for the actual Engaz web/PWA domains before enabling production sign-up.
4. Use the dashboard's password and rate-limit settings appropriate for the project.

The current UI supports email/password sign-up, sign-in, token refresh, and sign-out. When email confirmation is required, the user must confirm the email before signing in.

## Marketplace behavior

- New submissions require an authenticated Supabase user.
- The client sets `created_by` to the authenticated user's UUID; database RLS and the hardening trigger independently validate ownership and the initial `pending_review` state.
- New listings are submitted to `public.marketplace_listings` and remain private until an authorized reviewer approves and publishes them.
- Existing `engaz_marketplace_submissions_v1` browser data is retained locally and is not silently migrated or uploaded.
- This phase does not yet upload listing photos. Image upload must be added only after validating Storage object policies against the exact media metadata row and testing customer/moderator access with real JWTs.

## Private contact data

The listing's contact field is stored separately in `public.marketplace_listing_contacts`, not in the publicly readable listing row. The private table has RLS policies for the listing owner and authorized `admin` / `deputy_admin` reviewers. Anonymous access is not granted. The migration copies any legacy contact values into the private table, clears the legacy `marketplace_listings.contact_text` column, and blocks future writes to that legacy column.

Apply migrations in this order on a disposable project:

1. `20261231010000_marketplace_private_schema.sql`
2. `20261231020000_marketplace_audit_immutable_controls.sql`
3. `20261231030000_marketplace_storage_no_hard_delete.sql`
4. `20261231040000_marketplace_private_contacts.sql`

The fourth migration must be tested with an anonymous JWT, an owner JWT, and authorized staff JWTs. Verify that anonymous users cannot select the private contact table; an owner can read only their own contact record; staff can read contact records for review; and attempts to write contact data to the legacy public column fail.

## Required verification before production

1. Apply the reviewed marketplace migrations to a disposable Supabase project first.
2. Verify the actual project URL and publishable/anon key are for the intended project.
3. Test sign-up, email confirmation, sign-in, refresh, and sign-out.
4. Test customer submission and confirm the row is `pending_review`.
5. Confirm anonymous users cannot read pending rows and cannot insert listings.
6. Confirm owners cannot update review status and cannot read another owner's pending listing.
7. Confirm approved/published visibility only follows the authorized review workflow.
8. Run the SQL smoke test and the role test matrix; record actual results.

No production migration, merge, or deployment is performed by this setup document.
