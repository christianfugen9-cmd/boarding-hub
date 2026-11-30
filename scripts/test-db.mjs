// Database test: runs the real migrations, the old-demo cleanup and the new seed in PGlite (real PostgreSQL
// in WASM) with Supabase-like auth/storage stubs, then checks RLS, grants, RPC rules and the full
// boarding-house transfer workflow. Usage: npm run test:db
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { readFileSync } from 'node:fs'

const ROOT = process.argv[2] || '.'
const read = (f) => readFileSync(`${ROOT}/${f}`, 'utf8')
const db = new PGlite({ extensions: { pgcrypto } })
let pass = 0, failN = 0
const ok = (name, cond, extra = '') => { cond ? pass++ : failN++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra && !cond ? '  — ' + extra : ''}`) }
const section = (t) => console.log(`\n— ${t}`)

await db.exec(`
create extension if not exists pgcrypto;
create role anon nologin; create role authenticated nologin;
create schema auth; create schema storage;
create table auth.users (instance_id uuid, id uuid primary key, aud text, role text, email text unique, encrypted_password text, email_confirmed_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb, created_at timestamptz, updated_at timestamptz, confirmation_token text, email_change text, email_change_token_new text, recovery_token text);
create table auth.identities (id uuid primary key, user_id uuid references auth.users(id) on delete cascade, provider_id text, identity_data jsonb, provider text, last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz, unique (provider_id, provider));
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
grant usage on schema public, auth, storage to anon, authenticated;
grant select, insert, delete on storage.objects to authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;
`)

const step = async (name, sql) => { try { await db.exec(sql); ok(name, true) } catch (e) { ok(name, false, e.message); process.exit(1) } }
const one = async (sql, params) => (await db.query(sql, params)).rows[0]
const ID = async (email) => (await one(`select id from auth.users where email = $1`, [email]))?.id

section('migrations, old data, cleanup, new seed')
await step('0001 executes', read('supabase/migrations/0001_boarding_hub.sql'))
await step('0002 executes', read('supabase/migrations/0002_transfers_moveouts.sql'))
await step('0001 + 0002 are re-runnable', read('supabase/migrations/0001_boarding_hub.sql') + read('supabase/migrations/0002_transfers_moveouts.sql'))
await step('old demo seed loads (simulates the current live database)', read('supabase/tests/old_demo_seed.sql'))

// A REAL user + listing that must survive the cleanup. An old demo tenant holds a space in it.
const realLL = (await one(`insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'real.landlord@example.com', '{"role":"landlord","full_name":"Real Landlord"}') returning id`)).id
const realProp = (await one(`insert into properties (landlord_id, name, address, city, status) values ($1, 'Real House', 'Brgy. Real, Dipolog City', 'Dipolog City', 'pending') returning id`, [realLL])).id
const realRoom = (await one(`insert into rooms (property_id, room_number, room_type, monthly_rent, capacity, held) values ($1, 'R1', 'single', 2000, 1, 1) returning id`, [realProp])).id
await db.query(`insert into reservations (tenant_id, room_id, property_id, move_in_date, contact_phone, status) values ((select id from auth.users where email='tenant2@demo.boardinghub.ph'), $1, $2, current_date + 9, '09201234504', 'approved')`, [realRoom, realProp])

await step('cleanup_old_demo.sql executes', read('supabase/cleanup_old_demo.sql'))
ok('old demo accounts removed', (await one(`select count(*)::int c from auth.users where email like '%@demo.boardinghub.ph' and email <> 'admin@demo.boardinghub.ph'`)).c === 0)
ok('old demo listings removed', (await one(`select count(*)::int c from properties where is_demo`)).c === 0)
ok('no orphaned rows left', (await one(`select (select count(*) from reservations where tenant_id not in (select id from profiles)) + (select count(*) from rental_bills where tenant_id not in (select id from profiles)) + (select count(*) from rooms where property_id not in (select id from properties)) as c`)).c == 0)
ok('admin account kept', !!(await ID('admin@demo.boardinghub.ph')))
ok('real user + listing kept', !!(await one(`select 1 x from properties where id = $1`, [realProp])))
ok("real room's hold from deleted demo tenant released", (await one(`select held from rooms where id = $1`, [realRoom])).held === 0)
ok('backup tables hold the removed data', (await one(`select (select count(*) from backup.old_demo_users)::int u, (select count(*) from backup.old_demo_properties)::int p`)).u === 6)
await step('cleanup is re-runnable (nothing left to delete)', read('supabase/cleanup_old_demo.sql'))
ok('backup not duplicated by re-run', (await one(`select count(*)::int c from backup.old_demo_users`)).c === 6)
await step('new seed executes', read('supabase/seed.sql'))
await step('new seed is re-runnable', read('supabase/seed.sql'))

const U = {
  admin: await ID('admin@demo.boardinghub.ph'), dap: await ID('dapitanlandlord@demo.com'), dip: await ID('dipologlandlord@demo.com'),
  t1: await ID('tenant1@demo.com'), t2: await ID('tenant2@demo.com'), real: realLL,
}
const as = async (who, sql, params = []) => {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${who ? U[who] : ''}', false); set role ${who ? 'authenticated' : 'anon'};`)
  try { return await db.query(sql, params) } finally { await db.exec('reset role') }
}
const val = async (who, sql, params) => Object.values((await as(who, sql, params)).rows[0] || {})[0]
const expectErr = async (name, who, sql, re, params) => {
  try { await as(who, sql, params); ok(name, false, 'no error raised') } catch (e) { ok(name, re.test(e.message), e.message) }
}
const P = { dap: (await one(`select id from properties where name = 'Dapitan City Boarding House'`)).id, dip: (await one(`select id from properties where name = 'Dipolog City Boarding House'`)).id }
const room = async (num) => (await one(`select id from rooms where room_number = $1 and property_id in ($2, $3)`, [num, P.dap, P.dip])).id
const R = { d101: await room('101'), d102: await room('102'), d103: await room('103'), p201: await room('201'), p202: await room('202'), p203: await room('203') }
const counts = async (id) => one(`select occupied, held from rooms where id = $1`, [id])
const today = (await one(`select _today()::text d`)).d

section('accounts & ownership')
ok('exactly 4 demo landlord/tenant accounts + admin', (await one(`select count(*)::int c from profiles where is_demo`)).c === 5)
ok('4 demo accounts have correct roles', (await one(`select count(*)::int c from profiles where (email in ('dapitanlandlord@demo.com','dipologlandlord@demo.com') and role='landlord') or (email in ('tenant1@demo.com','tenant2@demo.com') and role='tenant')`)).c === 4)
ok('properties linked to owners by user ID', (await one(`select count(*)::int c from properties where (id=$1 and landlord_id=$3) or (id=$2 and landlord_id=$4)`, [P.dap, P.dip, U.dap, U.dip])).c === 2)
ok('tenant 1 rents in Dapitan, tenant 2 in Dipolog', (await one(`select count(*)::int c from tenancies where status='active' and ((tenant_id=$1 and property_id=$3) or (tenant_id=$2 and property_id=$4))`, [U.t1, U.t2, P.dap, P.dip])).c === 2)
ok('room counters match tenancies & holds', (await one(`select count(*)::int c from rooms r where occupied <> (select count(*) from tenancies t where t.room_id=r.id and status='active') or held <> (select count(*) from reservations x where x.room_id=r.id and status='approved')`)).c === 0)
await db.query(`insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'hacker@test.ph', '{"role":"admin","full_name":"H"}')`)
ok('public signup still works; role=admin becomes tenant', (await one(`select role from profiles where email='hacker@test.ph'`)).role === 'tenant')
ok('dapitan landlord sees only own property', (await val('dap', `select count(*)::int from properties where landlord_id = auth.uid() or id = $1`, [P.dap])) === 1 && (await as('dap', `update properties set name='Hacked' where id = $1 returning id`, [P.dip])).rows.length === 0)
ok('dipolog landlord cannot edit Dapitan rooms', (await as('dip', `update rooms set monthly_rent = 1 where id = $1 returning id`, [R.d102])).rows.length === 0)
ok("dapitan landlord cannot see Dipolog tenant's bills", (await val('dap', `select count(*)::int from rental_bills where tenant_id = $1`, [U.t2])) === 0)

section('landlord contact (dynamic, by owner ID)')
let c = (await as(null, `select * from property_contact($1)`, [P.dap])).rows[0]
ok('Dapitan listing shows Dapitan Landlord contact', c?.full_name === 'Dapitan Landlord' && c.email === 'dapitanlandlord@demo.com' && c.phone === '09170001001', JSON.stringify(c))
c = (await as(null, `select * from property_contact($1)`, [P.dip])).rows[0]
ok('Dipolog listing shows Dipolog Landlord contact', c?.full_name === 'Dipolog Landlord' && c.email === 'dipologlandlord@demo.com', JSON.stringify(c))
ok('unpublished listing contact hidden from guests', (await as(null, `select * from property_contact($1)`, [realProp])).rows.length === 0)
ok('guest still cannot read profiles table', (await val(null, `select count(*)::int from profiles`)) === 0)
await as('dap', `update profiles set public_phone = '09179998888', public_email = 'new.dapitan@demo.com' where id = auth.uid()`)
c = (await as(null, `select * from property_contact($1)`, [P.dap])).rows[0]
ok('updated landlord contact reflects on listing', c.phone === '09179998888' && c.email === 'new.dapitan@demo.com', JSON.stringify(c))
await expectErr('invalid public phone rejected', 'dap', `update profiles set public_phone = '12345' where id = auth.uid()`, /profiles_public_phone_check/)
ok("landlord cannot change another landlord's contact", (await as('dap', `update profiles set public_phone = '09170000000' where id = $1 returning id`, [U.dip])).rows.length === 0)
await expectErr('landlord cannot self-promote to admin', 'dap', `update profiles set role = 'admin' where id = auth.uid()`, /permission denied/)

section('guest access')
ok('guest sees the 2 published demo listings only', (await val(null, `select count(*)::int from properties`)) === 2)
ok('guest sees no reservations / move-outs data', (await val(null, `select count(*)::int from reservations`)) === 0)
await expectErr('guest cannot read move-out requests', null, `select count(*) from move_out_requests`, /permission denied/)
await expectErr('guest cannot call business RPCs', null, `select create_reservation($1, _today() + 3, '09170000000')`, /permission denied/, [R.p202])

section('transfer: Tenant 1 (Dapitan → Dipolog)')
await expectErr('active tenant must pick a FUTURE move-in date', 't1', `select create_reservation($1, _today(), '09170003003')`, /future move-in date/, [R.p202])
await expectErr('cannot reserve the room you live in', 't1', `select create_reservation($1, _today() + 3, '09170003003')`, /already live in this room/, [R.d101])
const res1 = await val('t1', `select create_reservation($1, _today() + 3, '09170003003', 'Moving closer to school')`, [R.p202])
ok('tenant with active tenancy can reserve another boarding house', !!res1)
await expectErr('only one open reservation per tenant', 't1', `select create_reservation($1, _today() + 4, '09170003003')`, /already have an open reservation/, [R.p203])
await expectErr('tenant cannot insert reservations directly', 't1', `insert into reservations (tenant_id, room_id, property_id, move_in_date, contact_phone) values (auth.uid(), $1, $2, _today() + 5, '09170003003')`, /permission denied/, [R.p203, P.dip])
try { await db.query(`insert into reservations (tenant_id, room_id, property_id, move_in_date, contact_phone) values ($1, $2, $3, current_date + 5, '09170003003')`, [U.t1, R.p203, P.dip]); ok('DB constraint: second open reservation rejected', false) } catch (e) { ok('DB constraint: second open reservation rejected', /reservations_one_open_per_tenant/.test(e.message), e.message) }
ok('Dapitan landlord cannot see the Dipolog reservation', (await val('dap', `select count(*)::int from reservations where id = $1`, [res1])) === 0)
ok('Dipolog landlord sees the new request + notification', (await val('dip', `select count(*)::int from reservations where id = $1`, [res1])) === 1 && (await val('dip', `select count(*)::int from notifications where title = 'New reservation request'`)) >= 1)
await expectErr('Dapitan landlord cannot approve it', 'dap', `select approve_reservation($1)`, /not found/, [res1])
await as('dip', `select approve_reservation($1, 'Welcome!')`, [res1])
let r1 = await one(`select status, hold_until::text h, move_in_date::text m from reservations where id = $1`, [res1])
ok('approval holds a space with an expiry date (move-in + 7 days)', r1.status === 'approved' && (await counts(R.p202)).held === 1 && r1.h === (await one(`select ($1::date + 7)::text d`, [r1.m])).d, JSON.stringify(r1))
ok('current tenancy unaffected by approval', (await val('t1', `select count(*)::int from tenancies where status='active' and property_id = $1`, [P.dap])) === 1)
await expectErr('new move-in blocked while old tenancy active', 'dip', `select confirm_move_in($1)`, /still has an active tenancy/, [res1])

await expectErr('move-out needs a reason', 't1', `select request_move_out(_today() + 2, '')`, /reason/)
await expectErr('move-out date cannot be in the past', 't1', `select request_move_out(_today() - 1, 'Transferring')`, /from today onward/)
const mo1 = await val('t1', `select request_move_out(_today() + 2, 'Transferring to Dipolog', 'Room key will be returned')`)
ok('tenant submits move-out request', !!mo1)
await expectErr('only one open move-out per tenancy', 't1', `select request_move_out(_today() + 3, 'Again')`, /already have an open move-out/)
await expectErr('tenant cannot write move-outs directly', 't1', `update move_out_requests set status = 'completed' where id = $1`, /permission denied/, [mo1])
ok('Dipolog landlord cannot see the Dapitan move-out', (await val('dip', `select count(*)::int from move_out_requests`)) === 0)
ok('Tenant 2 cannot see Tenant 1 move-out', (await val('t2', `select count(*)::int from move_out_requests`)) === 0)
await expectErr('Dipolog landlord cannot review it', 'dip', `select review_move_out($1, true)`, /not found/, [mo1])
await expectErr('cannot complete before approval', 'dap', `select complete_move_out($1, _today())`, /Approve the move-out/, [mo1])
await as('dap', `select review_move_out($1, true, 'Please settle your balance')`, [mo1])
ok('tenancy still active after approval', (await one(`select status from tenancies where tenant_id = $1 and property_id = $2`, [U.t1, P.dap])).status === 'active')
await expectErr('actual move-out date cannot be in the future', 'dap', `select complete_move_out($1, _today() + 1)`, /future/, [mo1])
const balBefore = Number((await one(`select sum(amount - amount_paid) s from rental_bills where tenant_id = $1`, [U.t1])).s)
await as('dap', `select complete_move_out($1, _today(), 'Keys returned')`, [mo1])
const oldT = await one(`select status, end_date::text e from tenancies where tenant_id = $1 and property_id = $2`, [U.t1, P.dap])
ok('move-out completed → old tenancy Ended with end date', oldT.status === 'ended' && oldT.e === today, JSON.stringify(oldT))
ok('vacated space released (Dapitan 101 occupied 0)', (await counts(R.d101)).occupied === 0)
ok('outstanding balance preserved (not erased)', Number((await one(`select sum(amount - amount_paid) s from rental_bills where tenant_id = $1`, [U.t1])).s) === balBefore && balBefore > 0, String(balBefore))
ok('tenant notified of completion incl. balance', (await val('t1', `select count(*)::int from notifications where title = 'Move-out completed' and body like '%outstanding balance%'`)) === 1)
ok('Dipolog landlord told tenant is ready to move in', (await val('dip', `select count(*)::int from notifications where title = 'Tenant ready to move in'`)) === 1)
const newT = await val('dip', `select confirm_move_in($1)`, [res1])
ok('new tenancy activated in Dipolog', (await one(`select status from tenancies where id = $1`, [newT])).status === 'active')
ok('hold converted to occupancy (Dipolog 202: held 0, occupied 1)', JSON.stringify(await counts(R.p202)) === '{"occupied":1,"held":0}')
try { await db.query(`insert into tenancies (tenant_id, room_id, property_id, monthly_rent, start_date) values ($1, $2, $3, 1500, current_date)`, [U.t1, R.d103, P.dap]); ok('two simultaneous active tenancies impossible', false) } catch (e) { ok('two simultaneous active tenancies impossible', /tenancies_one_active_per_tenant/.test(e.message), e.message) }
ok('tenant sees previous + current tenancy history', (await val('t1', `select count(*)::int from tenancies`)) === 2)
ok('tenant still sees old bills & payments', (await val('t1', `select count(*)::int from rental_bills where property_id = $1`, [P.dap])) === 3 && (await val('t1', `select count(*)::int from payments where property_id = $1`, [P.dap])) === 4)
ok('previous landlord keeps access to former tenant records', (await val('dap', `select count(*)::int from rental_bills where tenant_id = $1`, [U.t1])) === 3 && (await val('dap', `select count(*)::int from profiles where id = $1`, [U.t1])) === 1)
ok("previous landlord cannot see tenant's NEW tenancy", (await val('dap', `select count(*)::int from tenancies where tenant_id = $1 and property_id = $2`, [U.t1, P.dip])) === 0)
ok('new landlord cannot see old Dapitan bills', (await val('dip', `select count(*)::int from rental_bills where tenant_id = $1`, [U.t1])) === 0)
await expectErr('old landlord can no longer bill the ended tenancy', 'dap', `select create_bill((select id from tenancies where tenant_id = $1 and property_id = $2), _today(), 3000, _today() + 5)`, /active tenancies/, [U.t1, P.dap])

section('transfer: Tenant 2 (Dipolog → Dapitan), cancel / reject / expiry')
const res2a = await val('t2', `select create_reservation($1, _today() + 5, '09170004004')`, [R.d102])
await as('t2', `select cancel_reservation($1)`, [res2a])
ok('cancelling future reservation keeps current tenancy', (await val('t2', `select count(*)::int from tenancies where status='active'`)) === 1)
const res2b = await val('t2', `select create_reservation($1, _today() + 5, '09170004004')`, [R.d102])
await as('dap', `select reject_reservation($1, 'Room reserved for a relative')`, [res2b])
ok('rejected reservation keeps current tenancy', (await val('t2', `select count(*)::int from tenancies where status='active'`)) === 1)
const res2c = await val('t2', `select create_reservation($1, _today() + 1, '09170004004')`, [R.d101])
await as('dap', `select approve_reservation($1)`, [res2c])
ok('approval holds Dapitan 101', (await counts(R.d101)).held === 1)
await db.query(`update reservations set hold_until = _today() - 1 where id = $1`, [res2c])
await as(null, `select run_housekeeping()`)
ok('approved hold past its expiry date → Expired, space released', (await one(`select status from reservations where id = $1`, [res2c])).status === 'expired' && (await counts(R.d101)).held === 0)
ok('tenant + landlord notified of expiry', (await val('t2', `select count(*)::int from notifications where title = 'Reservation expired'`)) === 1 && (await val('dap', `select count(*)::int from notifications where title = 'Reservation expired'`)) === 1)
ok('expired reservation keeps current tenancy', (await val('t2', `select count(*)::int from tenancies where status='active'`)) === 1)
await expectErr('expired reservation cannot be moved in', 'dap', `select confirm_move_in($1)`, /expired/, [res2c])
const res2d = await val('t2', `select create_reservation($1, _today() + 2, '09170004004')`, [R.d103])
await db.query(`update reservations set move_in_date = _today() - 1 where id = $1`, [res2d])
await as('t2', `select run_housekeeping()`)
ok('pending request past its move-in date → Expired', (await one(`select status from reservations where id = $1`, [res2d])).status === 'expired')
const res2e = await val('t2', `select create_reservation($1, _today() + 3, '09170004004')`, [R.d102])
await as('dap', `select approve_reservation($1)`, [res2e])
const mo2 = await val('t2', `select request_move_out(_today(), 'Cheaper rent in Dapitan')`)
await as('t2', `select cancel_move_out($1)`, [mo2])
ok('tenant can cancel a move-out request', (await one(`select status from move_out_requests where id = $1`, [mo2])).status === 'cancelled')
const mo2b = await val('t2', `select request_move_out(_today(), 'Cheaper rent in Dapitan')`)
await as('dip', `select review_move_out($1, false, 'Please give 30 days notice')`, [mo2b])
ok('landlord can reject a move-out (tenancy stays active)', (await one(`select status from move_out_requests where id = $1`, [mo2b])).status === 'rejected' && (await val('t2', `select count(*)::int from tenancies where status='active'`)) === 1)
const mo2c = await val('t2', `select request_move_out(_today(), 'Cheaper rent in Dapitan')`)
await as('dip', `select review_move_out($1, true)`, [mo2c])
await as('dip', `select complete_move_out($1, _today())`, [mo2c])
await as('dap', `select confirm_move_in($1)`, [res2e])
ok('reverse transfer completes (Tenant 2 now active in Dapitan)', (await one(`select property_id from tenancies where tenant_id = $1 and status = 'active'`, [U.t2])).property_id === P.dap)
ok('Dipolog 201 freed, Dapitan 102 occupied', (await counts(R.p201)).occupied === 0 && (await counts(R.d102)).occupied === 1)

section('availability, maintenance, overbooking')
await as('dap', `update rooms set under_maintenance = true where id = $1`, [R.d103])
await expectErr('room under maintenance refuses reservations', 't1', `select create_reservation($1, _today() + 3, '09170003003')`, /under maintenance/, [R.d103])
await as('dap', `update rooms set under_maintenance = false where id = $1`, [R.d103])
ok('tenant cannot toggle room maintenance', (await as('t1', `update rooms set under_maintenance = true where id = $1 returning id`, [R.d103])).rows.length === 0)
ok('other landlord cannot toggle room maintenance', (await as('dip', `update rooms set under_maintenance = true where id = $1 returning id`, [R.d103])).rows.length === 0)
await db.query(`insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'x1@test.ph', '{"role":"tenant","full_name":"X1"}'), (gen_random_uuid(), 'x2@test.ph', '{"role":"tenant","full_name":"X2"}')`)
U.x1 = await ID('x1@test.ph'); U.x2 = await ID('x2@test.ph')
const rx1 = await val('x1', `select create_reservation($1, _today() + 3, '09170000011')`, [R.d101])
const rx2 = await val('x2', `select create_reservation($1, _today() + 3, '09170000012')`, [R.d101])
await as('dap', `select approve_reservation($1)`, [rx1])
await expectErr('second approval on a full room blocked (no overbooking)', 'dap', `select approve_reservation($1)`, /No available space/, [rx2])
await expectErr('direct counter tampering blocked', 'dap', `update rooms set held = 0 where id = $1`, /permission denied/, [R.d101])
try { await db.query(`update rooms set occupied = capacity + 1 where id = $1`, [R.d101]); ok('CHECK constraint stops occupancy > capacity', false) } catch (e) { ok('CHECK constraint stops occupancy > capacity', /rooms_no_overbooking/.test(e.message), e.message) }
await as('dap', `select cancel_reservation($1)`, [rx1])
ok('cancel releases the hold', (await counts(R.d101)).held === 0)

section('rent reminders, payments, maintenance, end tenancy')
const t2bill = (await one(`select id from rental_bills where tenant_id = $1 and status <> 'paid' limit 1`, [U.t2])).id
await db.query(`update rental_bills set due_date = _today() + 2, reminder_sent_at = null where id = $1`, [t2bill])
await as(null, `select run_housekeeping()`); await as(null, `select run_housekeeping()`)
ok('one "Rent due soon" reminder per bill', (await val('t2', `select count(*)::int from notifications where title = 'Rent due soon'`)) === 1)
const t1new = (await one(`select id from tenancies where tenant_id = $1 and status = 'active'`, [U.t1])).id
await as('dip', `select create_bill($1, date_trunc('month', _today())::date, 2500, _today() + 5)`, [t1new])
const bill = (await one(`select id from rental_bills where tenancy_id = $1`, [t1new])).id
await expectErr('duplicate monthly bill rejected', 'dip', `select create_bill($1, _today(), 2500, _today() + 5)`, /already exists/, [t1new])
await expectErr("proof path must be in tenant's folder", 't1', `select submit_payment($1, 100, 'gcash', 'R', 'someoneelse/x.jpg')`, /Invalid proof/, [bill])
const p1 = await val('t1', `select submit_payment($1, 2000, 'gcash', 'GC1', $2)`, [bill, `${U.t1}/a.jpg`])
await as('dip', `select verify_payment($1)`, [p1])
await expectErr('duplicate verification rejected', 'dip', `select verify_payment($1)`, /already been processed/, [p1])
ok('verified payment → partially paid', (await one(`select status from rental_bills where id = $1`, [bill])).status === 'partially_paid')
const m = await val('t1', `select create_maintenance('water', 'No water at all today in room 202')`)
await expectErr('old landlord cannot update new maintenance request', 'dap', `select update_maintenance($1, 'resolved')`, /not found/, [m])
await as('dip', `select update_maintenance($1, 'in_progress', 'Checking pump')`, [m])
ok('maintenance update notifies tenant', (await val('t1', `select count(*)::int from notifications where title = 'Maintenance update'`)) >= 1)
const mo3 = await val('t1', `select request_move_out(_today() + 10, 'Graduating')`)
await as('dip', `select end_tenancy($1)`, [t1new])
ok('landlord ending tenancy closes the open move-out', (await one(`select status from move_out_requests where id = $1`, [mo3])).status === 'completed' && (await counts(R.p202)).occupied === 0)

section('storage & admin')
await db.query(`insert into storage.objects (bucket_id, name) values ('payment-proofs', $1)`, [`${U.t1}/a.jpg`])
ok('landlord can read proof for own property', (await val('dip', `select count(*)::int from storage.objects where name = $1`, [`${U.t1}/a.jpg`])) === 1)
ok('other landlord cannot read that proof', (await val('dap', `select count(*)::int from storage.objects where name = $1`, [`${U.t1}/a.jpg`])) === 0)
await expectErr("tenant cannot upload into another user's folder", 't1', `insert into storage.objects (bucket_id, name) values ('payment-proofs', $1)`, /row-level security/, [`${U.t2}/x.jpg`])
const stats = (await as('admin', `select admin_stats() s`)).rows[0].s
ok('admin access works (stats)', stats.published === 2 && stats.landlords === 3, JSON.stringify(stats))
ok('admin sees all move-out requests', (await val('admin', `select count(*)::int from move_out_requests`)) >= 4)
await expectErr('tenant cannot read admin stats', 't1', `select admin_stats()`, /not allowed/)
await expectErr('tenant cannot call internal helpers', 't1', `select _finish_tenancy($1, _today())`, /permission denied/, [t1new])

console.log(`\n${pass} passed, ${failN} failed`)
process.exit(failN ? 1 : 0)
