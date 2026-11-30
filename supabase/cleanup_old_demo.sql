-- =====================================================================
-- ONE-TIME CLEANUP of the OLD fictional demo data (6 old demo accounts + their listings).
-- DESTRUCTIVE: run only once, after migrations/0002 and BEFORE the new seed.sql.
--
-- * Touches ONLY the six old demo emails below and the properties they own.
-- * The admin account (admin@demo.boardinghub.ph) and every real user are kept.
-- * Everything removed is first copied into the private "backup" schema
--   (not exposed to the API). Re-running is harmless: it finds nothing to delete.
-- * Room counters are recomputed afterwards, so any real listing whose space was
--   held/occupied by an old demo tenant is released correctly.
-- =====================================================================
begin;

create schema if not exists backup;
revoke all on schema backup from public;
do $$ begin execute 'revoke all on schema backup from anon, authenticated'; exception when undefined_object then null; end $$;

create temp table _old_users on commit drop as
  select id from auth.users where email in (
    'landlord@demo.boardinghub.ph', 'landlord2@demo.boardinghub.ph',
    'tenant@demo.boardinghub.ph', 'tenant2@demo.boardinghub.ph', 'tenant3@demo.boardinghub.ph', 'tenant4@demo.boardinghub.ph');
create temp table _old_props on commit drop as
  select id from public.properties where landlord_id in (select id from _old_users);

-- ---------- backup (kept on first run; later runs append nothing new) ----------
create table if not exists backup.old_demo_users as select id, email, raw_user_meta_data, created_at from auth.users where false;
create table if not exists backup.old_demo_profiles as select * from public.profiles where false;
create table if not exists backup.old_demo_properties as select * from public.properties where false;
create table if not exists backup.old_demo_property_images as select * from public.property_images where false;
create table if not exists backup.old_demo_rooms as select * from public.rooms where false;
create table if not exists backup.old_demo_reservations as select * from public.reservations where false;
create table if not exists backup.old_demo_tenancies as select * from public.tenancies where false;
create table if not exists backup.old_demo_rental_bills as select * from public.rental_bills where false;
create table if not exists backup.old_demo_payments as select * from public.payments where false;
create table if not exists backup.old_demo_maintenance_requests as select * from public.maintenance_requests where false;
create table if not exists backup.old_demo_move_out_requests as select * from public.move_out_requests where false;
create table if not exists backup.old_demo_notifications as select * from public.notifications where false;

insert into backup.old_demo_users select id, email, raw_user_meta_data, created_at from auth.users where id in (select id from _old_users);
insert into backup.old_demo_profiles select * from public.profiles where id in (select id from _old_users);
insert into backup.old_demo_properties select * from public.properties where id in (select id from _old_props);
insert into backup.old_demo_property_images select * from public.property_images where property_id in (select id from _old_props);
insert into backup.old_demo_rooms select * from public.rooms where property_id in (select id from _old_props);
insert into backup.old_demo_reservations select * from public.reservations where tenant_id in (select id from _old_users) or property_id in (select id from _old_props);
insert into backup.old_demo_tenancies select * from public.tenancies where tenant_id in (select id from _old_users) or property_id in (select id from _old_props);
insert into backup.old_demo_rental_bills select * from public.rental_bills where tenant_id in (select id from _old_users) or property_id in (select id from _old_props);
insert into backup.old_demo_payments select * from public.payments where tenant_id in (select id from _old_users) or property_id in (select id from _old_props);
insert into backup.old_demo_maintenance_requests select * from public.maintenance_requests where tenant_id in (select id from _old_users) or property_id in (select id from _old_props);
insert into backup.old_demo_move_out_requests select * from public.move_out_requests where tenant_id in (select id from _old_users) or property_id in (select id from _old_props);
insert into backup.old_demo_notifications select * from public.notifications where user_id in (select id from _old_users);

-- ---------- delete (children first) ----------
delete from public.notifications where user_id in (select id from _old_users);
delete from public.payments where tenant_id in (select id from _old_users) or property_id in (select id from _old_props);
delete from public.maintenance_requests where tenant_id in (select id from _old_users) or property_id in (select id from _old_props);
delete from public.move_out_requests where tenant_id in (select id from _old_users) or property_id in (select id from _old_props);
delete from public.rental_bills where tenant_id in (select id from _old_users) or property_id in (select id from _old_props);
delete from public.tenancies where tenant_id in (select id from _old_users) or property_id in (select id from _old_props);
delete from public.reservations where tenant_id in (select id from _old_users) or property_id in (select id from _old_props);
delete from public.rooms where property_id in (select id from _old_props);
delete from public.property_images where property_id in (select id from _old_props);
delete from public.properties where id in (select id from _old_props);
delete from auth.users where id in (select id from _old_users);   -- cascades to profiles and identities

-- ---------- repair counters on every remaining room ----------
update public.rooms r set
  occupied = (select count(*) from public.tenancies t where t.room_id = r.id and t.status = 'active'),
  held     = (select count(*) from public.reservations x where x.room_id = r.id and x.status = 'approved')
where r.occupied <> (select count(*) from public.tenancies t where t.room_id = r.id and t.status = 'active')
   or r.held     <> (select count(*) from public.reservations x where x.room_id = r.id and x.status = 'approved');

commit;

-- Check: should return 0
-- select count(*) from auth.users where email like '%@demo.boardinghub.ph' and email <> 'admin@demo.boardinghub.ph';
