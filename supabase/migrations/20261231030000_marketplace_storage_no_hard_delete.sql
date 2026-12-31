-- ENGAZ marketplace storage hard-delete guard
-- Must run after 20261231010000_marketplace_private_schema.sql and
-- 20261231020000_marketplace_audit_immutable_controls.sql.
-- Removes the exact bucket-scoped DELETE policy created by the base migration.
-- Soft-removal is represented by marketplace_listing_media.is_removed; the
-- underlying Storage object is retained and becomes unreadable through the
-- hardened metadata-join read policies.

begin;

drop policy if exists engaz_marketplace_media_object_delete on storage.objects;

commit;
