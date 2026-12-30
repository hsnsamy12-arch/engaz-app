# ENGAZ Marketplace Hardening Plan

**Status:** proposed design only. No migration is implemented or applied by this document.
**Related review:** [MARKETPLACE_SCHEMA_REVIEW.md](./MARKETPLACE_SCHEMA_REVIEW.md)

## 1. Security invariants

The implementation must preserve these invariants at the database boundary:

- A listing is created only as `pending_review`.
- Approval and publication are distinct, auditable transitions.
- A listing cannot be published unless it has a recorded approval.
- The creator identity and creation timestamp never change.
- Approval actor/time are set by the approval transition and cannot be rewritten.
- Material edits to public listing content after approval require a new review.
- Ordinary staff workflows never hard-delete listings, media metadata, or audit events.
- Private media remains inaccessible to unrelated users until its listing is published.
- Every administrative decision records the actor, action, reason, and state change.
- Financial events are append-only and are not stored as editable listing fields.

## 2. Listing lifecycle

Use a constrained lifecycle with explicit operations:

| Current state | Requested action | Next state | Required checks |
|---|---|---|---|
| — | Submit | pending_review | Authenticated owner; creator = auth.uid() |
| pending_review | Approve | approved | Authorized reviewer; record reviewer/time |
| pending_review | Reject | rejected | Authorized reviewer; non-empty reason |
| approved | Publish | published | Separate authorized action; approval exists |
| approved | Withdraw | archived | Authorized actor; reason |
| published | Unpublish | approved or archived | Authorized actor; reason; preserve published history |
| rejected | Resubmit | pending_review | Owner edits/resubmits; preserve prior rejection |
| archived | Restore | pending_review | Authorized actor; fresh review required |

Do not permit arbitrary direct writes to `status`. Prefer narrowly scoped database operations (RPCs or equivalent) for each transition, with RLS denying direct status changes. If SECURITY DEFINER functions are used, set a fixed safe search_path, schema-qualify objects, revoke default PUBLIC execution, grant only to intended roles, and verify the caller's role inside the function.

## 3. Immutable review audit

Create an append-only `marketplace_listing_events` table. Suggested columns:

- `id` UUID primary key
- `listing_id` UUID foreign key with a retention-safe deletion policy
- `actor_user_id` UUID (nullable only for documented system events)
- `actor_role` text snapshot
- `event_type` constrained enum/text
- `from_status` and `to_status`
- `reason` text
- `request_id` text/UUID for correlation
- `created_at` timestamptz assigned by the database

Grant INSERT only through the controlled transition path; deny UPDATE and DELETE to application roles. Add a trigger rejecting mutation as defense in depth. Do not use a cascade that erases event history when a listing is archived or otherwise retained.

Required event types include submission, approval, rejection, publication, unpublication, material edit submitted for review, archive, restoration, and media add/remove/replace.

## 4. Media and storage design

- Keep the bucket private.
- Provision a bucket only if absent. If it exists, inspect its current settings and stop on mismatch; do not silently overwrite them.
- Use object paths scoped to one listing UUID and one immutable media identifier, not user-controlled arbitrary paths.
- Require a matching pending listing and authorized uploader before upload.
- Register each object in media metadata and verify that listing ID, uploader ID, object path, MIME type, and size agree.
- Enforce size and allowed MIME types in storage configuration and server-side validation. MIME metadata and extensions alone do not prove file content.
- Prevent silent overwrite of an existing object key.
- Do not expose private signed URLs in public listing data. Generate short-lived access only after authorization.
- Public reads are allowed only when the parent listing is published and the media record is active.
- Replace/delete media through an audited soft-removal/replacement operation; retain the event and metadata history.

## 5. Role boundaries

| Capability | Customer/owner of listing | Provider | Deputy admin | Primary admin |
|---|---:|---:|---:|---:|
| Submit own listing | Yes | Only if product rules permit | No implicit privilege | Yes |
| Read own pending listing | Yes | No | Yes | Yes |
| Approve/reject | No | No | If explicitly granted | Yes |
| Publish/unpublish | No | No | If explicitly granted | Yes |
| Change primary owner account/recovery | No | No | Never | Owner-controlled |
| Change commission rules | No | No | No, unless separately approved | Owner-controlled |
| Delete historical audit/financial events | No | No | No | No routine delete |

The database must distinguish the primary owner from ordinary `admin` and `deputy_admin` roles. Do not infer primary ownership solely from a client-side flag or a role string editable by the user. Resolve the owner identity through a protected server-side authorization source. Do not implement this owner identity change until the current production role model has been inspected and a migration has been reviewed.

## 6. Financial ledger — separate scope

Do not mix financial records into marketplace listing tables. A separately reviewed ledger should represent events such as:

- charge assessed
- payment received (with external evidence/reference)
- commission accrued
- refund issued
- reversal
- adjustment
- payout requested
- payout approved
- payout completed

Each event should carry amount, currency, event time, actor, related request/order, counterparty, evidence reference, and the commission-rule version used. Corrections must be compensating events that reference the original event; do not overwrite or delete the original. A recorded payment event is not proof of receipt without reconciliation against the relevant payment/bank evidence.

Commission rules should be versioned with effective dates. Every accrued commission must retain the exact rule/version and calculation inputs used at the time. Changes apply prospectively unless an explicitly authorized correction event documents otherwise.

## 7. Safe migration strategy

1. Inspect the target database's existing tables, functions, triggers, grants, RLS policies, and storage bucket/policies. This is a read-only inventory step.
2. Create a new additive migration on a feature branch; do not rewrite an already shared migration without reviewing dependent branches.
3. Avoid broad `DROP POLICY` statements unless the migration first inventories and names the exact policy it owns. Do not drop unrelated policies in shared schemas such as `storage.objects`.
4. Avoid bucket upserts that change existing configuration.
5. Add constraints/triggers before granting transition privileges.
6. Use a disposable Supabase project to run migrations and test all roles.
7. Test both allowed and denied paths, including direct SQL/API attempts that bypass the UI.
8. Run regression checks for existing service requests, providers, commissions, profiles, business listings, and attachment storage.
9. Only after a complete review, ask the owner to approve the exact production project, migration filename, and commit SHA.
10. Apply production migration as a separate explicitly approved operation; verify results and retain rollback/restore plan.

## 8. Minimum automated test coverage

Tests must prove:

- Insert cannot start as approved, rejected, published, or archived.
- Only permitted lifecycle transitions succeed.
- Approval and publication cannot occur in one step.
- Missing rejection/archive/unpublish reasons are rejected.
- Creator and creation time cannot be changed.
- Reviewer identity and approval time cannot be rewritten.
- A material edit to an approved/published listing requires fresh review.
- Customer cannot approve, publish, or inspect another user's pending listing.
- Provider cannot obtain staff review permissions.
- Deputy cannot alter owner identity, account recovery, commission rules, or historical ledger events.
- No application role can delete listing audit or financial history.
- Unpublished media is inaccessible to anon and unrelated authenticated users.
- Object upload without a matching authorized listing/media association is rejected.
- Existing bucket configuration is not silently mutated.
- Every successful transition emits exactly one immutable audit event.
- Existing Engaz RLS and storage workflows continue to pass regression tests.

## 9. Release status

This plan is not an implementation, legal registration, production security certification, or guarantee of ownership. It is an engineering acceptance specification. No production database, user account, role, payment destination, storage bucket, or deployment was changed.
