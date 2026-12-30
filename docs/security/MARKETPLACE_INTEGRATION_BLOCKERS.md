# ENGAZ Marketplace Integration and SQL Review — Release Blockers

Review date: 2026-12-31
Scope: source files on `feat/marketplace-supabase-secure-schema` and companion migration on `fix/marketplace-audit-and-immutable-controls`.
This is a source review only. No database migration, workflow, application build, or production setting was executed or changed by this review.

## Executive result

The marketplace is still a browser-local prototype, not a Supabase-backed marketplace. The companion SQL migration is not ready for production. Keep PR #27 and PR #30 as drafts until the blockers below are addressed and tested.

## Finding 1 — Marketplace submissions are localStorage-only (release blocker)

`Marketplace.jsx` reads and writes `engaz_marketplace_submissions_v1` using browser `localStorage`. Submission explicitly tells the user that the request is saved locally and is not sent to ENGAZ servers. There is no Supabase client import, authentication check, remote insert, Storage upload, or server-side moderation UI in this component.

Consequences:
- A listing submitted on one device is not visible to the administrator or another device.
- A local status label such as “قيد المراجعة” is not a real moderation state.
- Browser-local contact data may be visible to another person using the same browser profile.
- The current interface cannot truthfully advertise centralized review, image upload, or publication.

Required work:
- Add and configure the Supabase client using public project URL and anon key supplied only through build-time environment variables.
- Require an authenticated identity for submissions and bind creator identity from the verified session, never from a form field.
- Insert only `pending_review` records through the server-backed API.
- Upload media using the private Storage bucket and a metadata-first flow compatible with the final RLS design.
- Add an authenticated staff review queue and explicit review transitions.
- Keep user-facing notices accurate until the remote flow is implemented.

## Finding 2 — Supabase client dependency is absent (release blocker)

The inspected `package.json` on the prerequisite branch does not list `@supabase/supabase-js`. The current marketplace component also contains no client usage. A SQL schema by itself does not connect the React app to Supabase.

Required work:
- Add the official client dependency and lockfile update in a dedicated application integration change.
- Add environment validation that fails safely without exposing keys.
- Never include the Supabase service-role key in web or Android client bundles.

## Finding 3 — Staff media soft-removal trigger (source-level correction made; runtime verification pending)

The initial trigger required `new.uploaded_by = auth.uid()` unconditionally, which blocked a moderator from soft-removing customer-uploaded media. This source defect has now been corrected in the companion migration: INSERT binds the uploader to the authenticated user, while UPDATE preserves the original uploader metadata and allows the RLS-authorized moderator transition to be audited.

A structural assertion was added to `supabase/tests/marketplace_hardening_smoke.sql` to detect regression of this guard.

Still required:
- Execute the migration and smoke test in a disposable Supabase project.
- Run positive and negative role tests for owner removal, deputy removal, customer tampering, unauthorized users, and repeated removal.
- Confirm the actual RLS policy and trigger behavior together under real JWT claims.

This is a source-level correction only, not proof that the runtime behavior passes.

## Finding 4 — Current CI workflow will not validate this PR path (release blocker)

The inspected `.github/workflows/marketplace-ci.yml` push trigger targets `feat/engaz-marketplace-mvp`, while the hardening branch is `fix/marketplace-audit-and-immutable-controls`. Its pull_request trigger targets only PRs whose base is `main`, while PR #30 targets `feat/marketplace-supabase-secure-schema`. Therefore this workflow does not cover the current PR #30 branch/base combination.

Required correction:
- Use appropriate pull_request branch filters or remove the restrictive base filter.
- Add explicit SQL lint/structural checks and disposable-database integration tests.
- Ensure workflow execution is actually observed on PR #30; a workflow file existing in the repository is not evidence that it ran.

## Finding 5 — Base migration contains legacy broad staff role checks (authorization blocker)

The base and hardening migrations authorize marketplace moderation with `current_user_role() in ('admin','deputy_admin')`. This is not a distinct primary-owner model and does not establish the owner's exclusive recovery/ownership powers. The owner/deputy model document correctly describes this as unresolved.

Required work:
- Inspect the actual target project's profiles schema, role helper, and verified owner/deputy auth UUIDs.
- Replace broad role checks with server-side capability checks and a separately protected owner identity.
- Keep owner-only capabilities unavailable to deputy even through direct REST/RPC calls.
- Do not infer or hard-code UUIDs from names or emails.

## Finding 6 — Integration and regression tests have not run (release blocker)

The SQL smoke file is a structural check; it does not prove RLS behavior under real JWT claims, Storage object policy behavior, or owner/deputy separation. No disposable Supabase execution evidence was found in the reviewed material.

Required evidence:
- Apply both migrations in a disposable Supabase project.
- Run the role matrix for anon, customer A/B, provider, deputy, and primary owner.
- Test Storage insert/read/delete restrictions.
- Test existing ENGAZ requests, provider profiles, business listings, attachments, and financial records.
- Save redacted logs and exact commit SHA with the test report.

## Release decision

**Not ready to merge, apply to production, or publish.**

Safe next steps are code-only: fix the trigger defect, correct workflow triggers, implement the client-side Supabase integration on a dedicated branch, and prepare disposable-project tests. Production schema, user accounts, permissions, financial settings, merges, and deployment remain untouched pending separate explicit approval.
