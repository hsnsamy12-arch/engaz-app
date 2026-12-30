# ENGAZ Primary Owner and Deputy Access Model

Status: architecture specification only. This file intentionally does not contain executable SQL and does not change any account or database permission.

## Security objective

The primary owner account is the ultimate administrative authority for ENGAZ. The deputy is a separate person with a separate authentication identity and limited operational permissions. Deputy status must never imply ownership, account recovery authority, or permission to alter the primary owner's identity.

## Required identity model

1. Use the authenticated Supabase user UUID as the stable identity key. Never authorize by display name, email text supplied by the client, phone number, or a client-side role flag.
2. Establish one authoritative owner identity record, initialized only after the existing production auth/profile mapping has been inspected and the owner UUID has been verified.
3. The owner identity must not be self-claimed through public signup, profile editing, metadata, or a normal admin/deputy update.
4. The owner identity must be unique and protected from DELETE and ordinary UPDATE by application roles.
5. Ownership transfer, if ever required, must be a distinct, high-friction, explicitly approved process with re-authentication, independent audit evidence, and a recoverable transition plan. It must not be a normal role edit.
6. Keep the deputy as a distinct auth user and profile record. Never share the owner's login, password, recovery email, phone, OTP, or session.

## Permission separation

### Primary owner only
- Change or recover the primary owner identity.
- Appoint, suspend, or replace deputy administrators.
- Grant or revoke privileged capabilities.
- Approve changes to commission rules, payout destinations, and financial-control configuration.
- Authorize production database migrations, merges, and deployments.
- Initiate a formal ownership-transfer process.

### Deputy operational scope
- Review marketplace submissions and media.
- Approve, reject, publish, and archive marketplace listings within documented policy.
- View operational dashboards and audit events needed for assigned duties.
- Handle routine service/provider operations explicitly delegated to the deputy.

### Explicitly denied to deputy
- Change or remove the primary owner identity.
- Change the owner's email, phone, password, MFA, or recovery methods.
- Promote self or another user to primary owner or unrestricted super-admin.
- Transfer ownership or change the owner registry.
- Change commission rates, payment destinations, payout rules, or historical financial records.
- Delete or rewrite audit/financial history.
- Bypass approval, audit, or release gates.

## Authorization implementation requirements

- Replace broad `admin OR deputy_admin` checks with named capabilities, such as `marketplace.review`, `marketplace.publish`, `users.manage_deputies`, `owner.manage_identity`, and `finance.manage_rules`.
- Resolve capabilities server-side from verified database records. UI visibility is not authorization.
- Keep `owner.manage_identity` and ownership-transfer capabilities unavailable to deputy, even if the deputy can review listings.
- Use least-privilege grants and RLS policies. Prefer narrowly scoped database functions/RPCs for sensitive state transitions over direct table UPDATE.
- For SECURITY DEFINER functions: set a fixed safe search_path, schema-qualify objects, revoke EXECUTE from PUBLIC/anon/authenticated by default, then grant only to the intended role or controlled server path.
- Never expose the Supabase service-role key to browser/mobile clients.
- Audit every privileged operation with actor UUID, effective capability, target, timestamp, request/correlation ID, reason, and before/after values where appropriate.
- Treat audit history as append-only. Corrections must be new events, not edits to old events.

## Bootstrap and recovery controls

- Verify the real owner UUID against the current Supabase Auth user and profile records before initializing the owner registry.
- Do not infer the UUID from the saved owner name or email alone.
- Confirm the deputy UUID separately and verify that it is not the owner UUID.
- Record the owner recovery path and MFA state outside the app's ordinary profile-edit workflow.
- Test owner recovery and deputy suspension using disposable identities before any production change.
- Keep a documented emergency recovery procedure that does not grant the deputy implicit owner powers.

## Required tests

1. Deputy can perform allowed marketplace review operations.
2. Deputy cannot read or update owner identity/recovery fields.
3. Deputy cannot create or promote another owner/super-admin.
4. Deputy cannot modify capability assignments for owner-only capabilities.
5. Customer/provider cannot call privileged review functions.
6. Owner can manage deputy assignment through the controlled path.
7. A disabled deputy immediately loses delegated capabilities without changing owner identity.
8. Attempts to bypass RPCs with direct REST/table updates are denied by grants and RLS.
9. Audit records are created for all successful and denied privileged operations where the platform can record them.
10. Existing service requests, providers, business listings, marketplace media, and commission records continue to work.

## Release blockers

- The current marketplace migration uses `current_user_role() in ('admin','deputy_admin')`, so it does not prove owner/deputy separation.
- The actual profile schema, role constraints, owner UUID, deputy UUID, and existing authorization functions have not yet been verified from the target Supabase project.
- No production identity or permission change is authorized by this document.
- Do not write or apply an owner-registry migration until the existing schema and identity mapping are inspected and the owner UUID is explicitly verified.
- Do not merge or deploy until the disposable-project tests pass and the owner approves the exact production change.

## Acceptance criteria

The model is not complete until the database rejects every deputy attempt to alter owner identity, owner recovery, owner-only capabilities, financial control settings, and ownership transfer—even when the request bypasses the application UI and calls the database API directly.
