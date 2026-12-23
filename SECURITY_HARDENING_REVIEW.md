# ENGAZ Security Hardening Review

## Scope

This branch is based on `feat/supabase-foundation` and is intended for review only.
It does not merge PR #4 and does not apply any SQL to the Supabase project.

## Application changes

- Authenticated mode starts with empty request, commission, and provider state instead of loading the legacy shared local-storage values.
- Authenticated server records are no longer merged with records from the shared device keys.
- The existing keys remain unchanged and untouched:
  - `engaz_saved_requests_v1`
  - `engaz_commission_records_v1`
  - `engaz_providers_v1`
- Sign-out clears account-specific records, attachments, request form data, and financial form data from the rendered application state.
- The deputy administrator is represented by a separate application role. The application exposes operational administration but does not expose profile/role management.
- Request status updates are checked in the client and guarded by a database trigger.
- Request attachments use a private Storage bucket, metadata rows, signed URLs, and explicit administrator approval before customer/provider visibility.

## New migrations

Apply only after review against the live schema and after testing in a separate staging project.

1. `20261223010000_request_transition_audit.sql`
   - Enforces allowed request status transitions.
   - Restricts providers to requests assigned to their approved provider profile.
   - Records status and provider-assignment changes in an append-only audit table.

2. `20261223020000_private_request_attachments.sql`
   - Creates a private `request-attachments` bucket.
   - Limits files to 10 MiB and an explicit MIME allow-list.
   - Stores attachment metadata and review status.
   - Allows customer upload only for their own requests.
   - Restricts provider access to approved attachments on assigned requests.

3. `20261223030000_protect_manager_profile.sql`
   - Revokes client-side update/delete/truncate privileges on `public.profiles`.
   - Prevents administrator and deputy accounts from changing profile roles through the authenticated client.

If PR #4 migrations are not yet present in the target database, review and apply its prerequisite migrations first, in their documented order. Do not apply this branch's migrations directly to production without a staging test.

## Required staging tests

- Sign in as customer A, sign out, then sign in as customer B on the same device; confirm no requests or financial data from A appear for B.
- Confirm legacy local-storage keys remain unchanged and are not overwritten in authenticated mode.
- Confirm sign-out clears all private form fields and rendered account data.
- Confirm a provider cannot update an unassigned request or skip from assignment directly to completion.
- Confirm admin and deputy can perform only intended operational actions and cannot update/delete rows in `public.profiles` through the authenticated client.
- Upload a PDF, image, and audio file; confirm files remain private while pending, are visible to administrators for review, and become visible to the customer/provider only after approval.
- Confirm rejected attachments are not shown to the customer/provider.
- Confirm the request audit trail records actor, role, status, and provider assignment changes.

## Known deployment limitations

- The branch contains client code and SQL migrations, but no migration has been run against the production Supabase project. SQL behavior, Storage policies, authentication/RLS interactions, and real-device upload/download flows still require staging verification before release.
- Commission payment evidence in the current ledger remains a text reference/description. It is not a verified bank receipt or proof-of-payment attachment.
- Legacy local records are preserved in the existing browser keys but are not automatically imported into authenticated accounts because their owner cannot be safely inferred.
