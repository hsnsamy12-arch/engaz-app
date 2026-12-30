# ENGAZ — Ownership, Administrative Governance & Financial Rights

**Document status:** Engineering requirements for review; not legal registration, a financial system, or proof of ownership by itself.
**Platform:** إنجاز | ENGAZ
**Declared project owner / primary manager:** سامي حسن العوض الفحل

## 1. Ownership and control

1. Treat the primary owner account as the root administrative identity.
2. The primary owner account, its recovery methods, and its role must not be changed, disabled, transferred, or deleted by a deputy, provider, customer, or ordinary administrator.
3. A deputy account is separate and receives only explicitly delegated operational permissions. It must not:
   - change the primary owner's email, credentials, recovery methods, or role;
   - transfer repository, Supabase, domain, app-store, or other project ownership;
   - appoint or promote another owner or super-admin;
   - alter commission rules, financial balances, or historical financial records without an owner-authorized workflow.
4. Keep repository ownership, domain registration, Supabase organization/project ownership, signing credentials, and publishing accounts under the owner's direct control. Never commit secrets or private signing keys to source control.
5. Record contributors, contractors, deliverables, licenses, and any transfer or assignment of intellectual-property rights in written agreements before accepting material contributions.

## 2. Financial records and commissions

1. Treat every charge, commission, receipt, refund, adjustment, and payout as a separately identified financial event.
2. Use an append-only ledger design: historical entries must not be silently edited or permanently deleted through the application.
3. Correct mistakes with a linked reversal or adjustment entry that preserves the original entry, reason, actor, timestamp, and reference.
4. Store the applicable commission rule/version with each transaction so later rule changes do not rewrite historical calculations.
5. Separate roles for recording, reviewing, and approving financial adjustments. Require explicit owner approval for changes to commission rules, payout destinations, or privileged financial settings.
6. Reconcile totals against actual payment-provider/bank evidence before presenting a figure as collected, payable, or settled. A database entry alone is not proof that money was received.
7. Do not advertise escrow, guaranteed payment, automatic settlement, or payment processing unless a compliant provider integration and its operational controls are actually implemented and tested.

## 3. Administrative audit trail

For each sensitive action, preserve an audit event with:
- actor user ID and role at the time;
- action and affected record;
- previous and new state where appropriate;
- timestamp and reason;
- request/correlation ID where available.

Audit events must be readable by the owner and protected from ordinary update/delete operations. Restrict access to personal and financial information by role and purpose.

## 4. Marketplace listings and media

1. New listings start in pending_review.
2. Approval and publication are separate actions.
3. Rejection records a reason; archiving hides a listing without erasing its history.
4. Do not provide permanent-delete controls for listings, media metadata, or audit history in the normal admin interface.
5. Keep review media private. Public access is allowed only for media belonging to a published listing.
6. Validate both database metadata and storage-object policies; verify file ownership, listing ID/path association, MIME type, and size.
7. A seller's own submission must never be able to approve or publish itself.

## 5. Required database safeguards before production

- Enforce immutable ownership fields (created_by, approval actor/timestamps, and financial origin references) with database triggers or narrowly scoped RPCs, not UI-only checks.
- Enforce legal status transitions at the database layer, including rejection, approval, publication, unpublishing, and archival.
- Remove listing/media DELETE grants and policies for normal application roles; use archival/reversal workflows instead.
- Add an append-only audit table and append-only financial ledger with tightly scoped insert/read permissions.
- Prevent users from changing their own role or elevating privileges.
- Use least-privilege grants and test anonymous, customer, provider, deputy, and primary-owner roles independently.
- Avoid broad changes to shared Supabase storage policies or existing buckets. Inspect current policies and bucket settings before any migration.
- Test migrations on a staging project and take a verified backup before production application.

## 6. Release and change control

- Keep changes in feature branches and pull requests.
- Require successful web, Android, security, and database-policy checks before merge.
- Do not bypass branch protection, required reviews, or signed-commit rules.
- Do not apply migrations to production, change role assignments, transfer ownership, publish the app, or alter payment destinations without a separately recorded owner approval.
- Document rollback steps and verify the resulting production state after every approved change.

## 7. Legal and operational evidence

This engineering document does not replace legal protection. Preserve dated source-code history, design/source files, brand-use records, domain and account receipts, contributor agreements, and contracts that state ownership of commissioned work. Consider appropriate trademark and copyright registration and local legal review before commercial launch. Do not claim a trademark or exclusive right is registered until the relevant authority confirms it.

## 8. Current implementation status

This document records requirements only. It does not mean that the database migration has been applied, that a financial ledger exists, that payment processing is active, that ownership has been legally registered, or that any production permission has changed. Those items require implementation, testing, and explicit approval.