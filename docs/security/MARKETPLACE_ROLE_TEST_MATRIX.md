# ENGAZ Marketplace — Role-Based Verification Matrix

Status: test specification only. No database was changed by this document.

## Preconditions

1. Use a disposable Supabase project, never the production project.
2. Apply the base marketplace migration, then the hardening companion migration.
3. Create separate test identities for: anonymous visitor, customer A, customer B, provider, deputy administrator, and primary owner.
4. Record each test identity's auth UUID and verified profile role in the test report. Do not copy production credentials or tokens into GitHub.
5. Confirm the test environment's `public.current_user_role()` behavior before running the matrix.

## Required role matrix

| Capability | Anonymous | Customer A | Customer B | Provider | Deputy | Primary owner |
|---|---:|---:|---:|---:|---:|---:|
| Read published listings | Allow | Allow | Allow | Allow | Allow | Allow |
| Read pending listing owned by A | Deny | Allow | Deny | Deny | Allow | Allow |
| Submit own listing as pending | Deny | Allow | Allow | Allow | Staff path only | Staff path only |
| Insert a listing directly as approved/published | Deny | Deny | Deny | Deny | Deny | Deny |
| Approve/reject/publish listings | Deny | Deny | Deny | Deny | Allow | Allow |
| Change creator UUID or creation timestamp | Deny | Deny | Deny | Deny | Deny | Deny |
| Hard-delete listing or media metadata | Deny | Deny | Deny | Deny | Deny | Deny |
| Read unlisted private media | Deny | Own only | Deny | Deny | Allow | Allow |
| Upload media without matching metadata row | Deny | Deny | Deny | Deny | Deny | Deny |
| Change marketplace ownership/primary-owner identity | Deny | Deny | Deny | Deny | Deny | Owner-controlled, audited |

The last row is a required product security property, not a claim that the current schema implements it. The current helper groups `admin` and `deputy_admin`; a separate owner identity and capability model must be designed and verified before release.

## Required negative tests

- Customer A cannot select, update, approve, publish, or archive Customer B's listing.
- A new row cannot be inserted in any state other than `pending_review`.
- A pending listing cannot jump directly to `published`; approval and publication are separate transitions.
- A rejected listing requires a non-empty rejection reason.
- A material edit to an approved or published listing requires re-review.
- Creator identity, creation timestamp, approval metadata, and publication metadata cannot be rewritten directly.
- Listing and media records cannot be hard-deleted by application roles.
- Audit events reject UPDATE and DELETE attempts.
- Public users cannot read pending/rejected/archived media or storage objects.
- Storage upload fails unless the matching media metadata row exists and its uploader, listing UUID, and storage path agree.
- Storage object deletion in the marketplace bucket is denied to authenticated application roles.
- Existing non-marketplace buckets and policies continue to work unchanged.

## Regression tests

- Existing service requests, provider profiles, business listings, request attachments, and commission records remain accessible under their existing policies.
- Existing admin login and account recovery still work.
- Deputy access remains separate from primary-owner recovery and ownership controls.
- Marketplace review, archive, restore, media removal, and resubmission preserve their event history.

## Evidence required before approval

For each test, record the environment, test identity role, operation, expected result, actual result, and pass/fail. Attach redacted SQL output or automated test logs. A structural catalog smoke test alone is insufficient: it does not prove RLS behavior for real JWT claims, Storage behavior, or owner/deputy separation.

## Release gate

Do not merge, apply to production, or publish the marketplace until all role-based positive and negative tests, Storage tests, and existing Engaz regression tests pass in the disposable project, and the exact production change receives separate explicit approval.
