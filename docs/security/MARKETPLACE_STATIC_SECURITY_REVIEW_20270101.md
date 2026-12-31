# ENGAZ Marketplace Static Security Review

Review date: 2027-01-01
Reviewed ref: `feat/marketplace-supabase-auth-integration`
Scope: marketplace migrations 100/200/300/400, smoke SQL, and existing role/owner security specifications.

## Review status

Static source review only. No Supabase project was connected, no SQL was executed, no JWT role tests were run, and no production settings or records were changed.

## Confirmed findings

### Blocker 1 — Owner and deputy still share the same marketplace staff authorization

The base and hardening migrations use `public.current_user_role() in ('admin','deputy_admin')` for staff read/update/review and media operations. This gives both roles the same marketplace staff path. It does not implement a primary-owner identity registry or owner-only capabilities. The owner/deputy architecture document itself lists this as unresolved.

**Required:** inspect the target project's real profile schema and verified owner/deputy Auth UUIDs, then implement server-side capabilities with owner-only controls. Do not guess UUIDs or apply a production policy change from display names.

### Blocker 2 — Migration 100 is unsafe as a standalone release state

Migration `20261231010000_marketplace_private_schema.sql` grants authenticated users DELETE on marketplace listings and media metadata and creates staff DELETE policies. Migration 200 later revokes those grants and drops those policies. Therefore the marketplace must not be exposed or treated as hardened after migration 100 alone; the full ordered migration chain and tests are release prerequisites.

### Blocker 3 — Private contact isolation is only completed by migration 400

Migration 100 includes `contact_text` directly on `marketplace_listings`, while the public listing policy permits reads of published rows. Migration 400 moves legacy contact values to `marketplace_listing_contacts`, clears the public column, and blocks future writes to it. Do not expose published listings between applying migration 100 and completing migration 400.

### Blocker 4 — Smoke test is structural, not a role/RLS integration test

`supabase/tests/marketplace_hardening_smoke.sql` checks trigger/policy/catalog presence, privileges, and bucket configuration. It does not authenticate as separate real users or exercise cross-owner reads, customer moderation attempts, deputy owner-control attempts, or Storage object access under real JWT claims. A PASS from this file alone cannot certify authorization.

### Blocker 5 — Storage and media tests need real end-to-end execution

The source defines a private `engaz-marketplace-media` bucket, metadata-first object insertion, joined read policies, and a restrictive DELETE guard. These are promising source controls, but their combined behavior has not been verified against the actual Supabase Storage API. Test anonymous/public reads, owner reads, deputy reads, unmatched object uploads, path mismatch, removed media, archived listings, and delete denial.

## Migration order required for a disposable test project

1. `20261231010000_marketplace_private_schema.sql`
2. `20261231020000_marketplace_audit_immutable_controls.sql`
3. `20261231030000_marketplace_storage_no_hard_delete.sql`
4. `20261231040000_marketplace_private_contacts.sql`
5. `supabase/tests/marketplace_hardening_smoke.sql`

Do not use production for this validation. Keep the app unavailable for public marketplace traffic until all four migrations have completed successfully and the role/Storage integration suite passes.

## Acceptance tests still required

- Anonymous can read only published, non-archived listings and their non-removed media.
- Customer A cannot read or alter Customer B's pending listing, contact, or media.
- Customer/provider cannot approve, reject, publish, archive, restore, or alter review metadata.
- Deputy can perform only explicitly delegated marketplace operations.
- Deputy cannot alter owner identity, owner recovery, owner-only capabilities, financial controls, or ownership transfer.
- Primary owner retains owner-only controls through a protected server-side path.
- No application role can hard-delete listings, media metadata, audit events, or contact records.
- Storage upload requires a matching metadata row, authenticated uploader, correct listing path, and eligible listing state.
- Storage object deletion is denied for the marketplace bucket, without affecting unrelated buckets.
- Existing requests, providers, business listings, attachments, and commission workflows continue to pass regression tests.

## Release decision

**Not approved for production or merge as a completed security implementation.** The next valid step is a disposable Supabase test environment with separate test identities and real JWT claims. After evidence is collected, prepare a narrowly scoped owner/deputy capability migration for review. No production change is authorized by this report.