-- ENGAZ: protect account identity and role fields from client-side edits.
-- Admin and deputy admin can operate the platform, but neither can alter
-- the primary manager's profile or promote/demote accounts through the app.
-- This migration is for review only and has NOT been applied.

begin;

revoke update, delete, truncate
  on table public.profiles
  from anon, authenticated;

commit;
