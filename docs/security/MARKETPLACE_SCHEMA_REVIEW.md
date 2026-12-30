# ENGAZ Marketplace Migration — Security Review

**Reviewed file:** `supabase/migrations/20261231010000_marketplace_private_schema.sql`  
**Review basis:** source inspection of the proposed migration on `feat/marketplace-supabase-secure-schema`.  
**Status:** findings only; this document does not modify or apply the migration, Supabase, roles, storage, or production data.

## Executive decision

**Do not apply the current migration to production yet.** The migration establishes useful initial RLS boundaries, but several database-level controls are incomplete. In particular, the review workflow can be bypassed through inserts, privileged users can delete records, mutable ownership/review fields are not protected, and there is no durable decision audit trail.

## Findings requiring correction

### 1. Review-state guard does not protect INSERT

The trigger is declared `BEFORE UPDATE` only. It rejects a direct pending-to-published update, but it does not independently reject an INSERT whose initial status is `approved` or `published`. The customer insert policy narrows ordinary authenticated inserts, but the invariant should be enforced by the database trigger for every write path, including privileged server-side paths.

**Required correction:** use a `BEFORE INSERT OR UPDATE` guard. On INSERT, require `pending_review`, null reviewer/approval/publication fields, and a valid creator. On UPDATE, enforce an explicit transition matrix and reject all unapproved transitions.

### 2. No immutable ownership and review metadata

The current admin update policy allows `admin` and `deputy_admin` to update rows without column-level or trigger-level protection. The migration does not prevent changes to `created_by`, `created_at`, `approved_by`, `approved_at`, or existing publication timestamps.

**Required correction:** make creator identity and creation time immutable; make approval identity/time set only by the controlled approval transition; preserve publication history; prevent staff from rewriting historical actors or timestamps. Use a narrowly scoped SECURITY DEFINER transition function only if necessary, with a fixed safe search_path and explicit authorization checks.

### 3. Destructive DELETE policies conflict with record preservation

The migration grants DELETE on listings and media metadata and creates admin/deputy delete policies. Media rows also use `ON DELETE CASCADE`, so deleting a listing can erase its media metadata. Storage object DELETE is also granted to owners of pending listings and admin/deputy users.

**Required correction:** remove routine DELETE privileges and policies for marketplace records and media metadata. Use an archive/withdrawal state and retain media metadata. Any exceptional legal/privacy deletion process must be separate, authorized, audited, and must not silently erase financial or audit records.

### 4. Missing append-only review audit

There is no dedicated audit table recording submission, approval, rejection, publication, unpublication, archive, restoration, and attempted privileged changes. A current status field alone cannot establish who made a decision or preserve its history.

**Required correction:** add an append-only audit table with listing ID, actor user ID, actor role snapshot, action, prior state, new state, reason, timestamp, and request/correlation ID. Prevent UPDATE/DELETE of audit rows through grants, RLS, and database safeguards. Record rejection reason and require it for rejection.

### 5. Storage bucket upsert can mutate an existing bucket

The `ON CONFLICT (id) DO UPDATE` clause overwrites the existing bucket's privacy, size limit, and allowed MIME types. This is a potentially unsafe side effect if the bucket already exists and is used by another workflow.

**Required correction:** do not silently rewrite an existing bucket. Create it only when absent, then explicitly inspect and validate its current configuration. If it exists with incompatible settings, stop and require a separately reviewed change.

### 6. Storage objects are not tied to a registered media row

The object INSERT policy checks the listing UUID in the first path segment and checks listing ownership/status or staff role. It does not require a matching `marketplace_listing_media` row, nor does it enforce the metadata row's `uploaded_by` and MIME/size values against the uploaded object.

**Required correction:** define a safe upload sequence and verify that each object is registered to the same listing and uploader. Enforce file size and MIME type at storage configuration and application validation; do not treat a filename extension as proof of content type. Prevent overwriting an existing object path unless an explicit replacement workflow is approved and audited.

### 7. Media metadata deletion and ownership checks need tightening

Owner DELETE is permitted while the listing is pending, and staff DELETE is unrestricted by listing state. The media table's `ON DELETE CASCADE` makes listing deletion destructive. The current policies also do not provide a controlled replacement workflow.

**Required correction:** retain metadata; use an explicit media removal/replacement event or soft-delete marker with audit history. Restrict staff operations to documented review actions.

### 8. Status and business-field validation is incomplete

The current trigger updates `updated_at`, but does not constrain all legal state changes or protect listing content after approval/publication. For example, privileged updates can alter listing content while leaving its state published.

**Required correction:** define which fields may change in each state. Require re-review when material public fields change. Define explicit unpublish/archive/reject transitions and retain reasons and history.

### 9. No financial ledger is implemented by this migration

This migration contains no append-only commission/payment ledger, no immutable commission-rule version attached to each transaction, and no approval workflow for adjustments or payouts.

**Required correction:** keep financial controls in a separately reviewed migration. Model charges, receipts, commissions, refunds, reversals, adjustments, and payouts as append-only events; never silently edit or delete historical financial events. A database record alone must not be treated as proof that money was received.

## Required validation before production

Run tests in a disposable Supabase project, not the production project, with separate anon, customer, provider, deputy, and owner/admin identities.

| Test | Expected result |
|---|---|
| Anonymous user reads pending/rejected listing | Denied / no rows |
| Anonymous user reads published listing | Allowed |
| Customer inserts own pending listing | Allowed |
| Customer inserts approved/published listing | Denied |
| Customer changes creator or review fields | Denied |
| Customer publishes own listing | Denied |
| Deputy attempts direct pending-to-published transition | Denied; must use separate approval then publication |
| Deputy attempts to delete listing/media/audit history | Denied |
| Owner/admin attempts to rewrite immutable creator/reviewer/timestamps | Denied |
| Rejection without a reason | Denied |
| Material edit to approved/published listing | Returns to review or is denied |
| Unpublished listing media requested anonymously | Denied |
| Owner accesses own pending media | Allowed |
| Unrelated user accesses pending media | Denied |
| Upload object without valid listing/media association | Denied |
| Existing bucket has unexpected settings | Migration stops without rewriting it |
| Audit row UPDATE or DELETE | Denied |
| Every review transition | Creates an immutable audit event |

## Release gates

1. Correct the migration in a separate feature branch; do not edit production directly.
2. Review the complete resulting SQL, including all existing policies and triggers on the target project.
3. Run the role-by-role test matrix against a disposable Supabase project.
4. Confirm no existing Engaz request, provider, commission, profile, business-listing, or storage policy is weakened.
5. Obtain explicit owner confirmation for the exact production project and migration version before any production application.
6. Keep merge, deployment, account/role changes, and production database execution as separate approval steps.

## Scope and limitation

This is a source-level review, not a live database inspection, penetration test, legal opinion, or proof that any protection is already deployed. No Supabase migration, RLS policy, storage bucket, account, permission, payment, or production setting was changed as part of this review.
