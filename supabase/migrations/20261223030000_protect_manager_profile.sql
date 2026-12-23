-- ENGAZ: protect account identity and role fields from client-side edits.
-- Admin and deputy admin can operate the platform, but neither can alter
-- the primary manager's profile or promote/demote accounts through the app.
-- This migration is for review only and has NOT been applied.

begin;

revoke update, delete, truncate
  on table public.profiles
  from anon, authenticated;

-- Also revoke any column-level UPDATE grants that are independent of table grants.
revoke update (id, full_name, phone, role)
  on table public.profiles
  from anon, authenticated;

commit;
