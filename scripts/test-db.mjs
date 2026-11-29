// Database test: runs the migration + seed in PGlite (real PostgreSQL in WASM) with Supabase-like
// auth/storage stubs, then checks RLS, column grants and RPC business rules. Usage: npm run test:db
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { readFileSync } from 'node:fs'

const ROOT = process.argv[2] || '.'
const db = new PGlite({ extensions: { pgcrypto } })
let pass = 0, failN = 0
const ok = (name, cond, extra = '') => { cond ? pass++ : failN++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + extra : ''}`) }

await db.exec(`
create extension if not exists pgcrypto;
create role anon nologin; create role authenticated nologin;
create schema auth; create schema storage;
create table auth.users (instance_id uuid, id uuid primary key, aud text, role text, email text, encrypted_password text, email_confirmed_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb, created_at timestamptz, updated_at timestamptz, confirmation_token text, email_change text, email_change_token_new text, recovery_token text);
create table auth.identities (id uuid primary key, user_id uuid, provider_id text, identity_data jsonb, provider text, last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz, unique (provider_id, provider));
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

const migration = readFileSync(`${ROOT}/supabase/migrations/0001_boarding_hub.sql`, 'utf8')
try { await db.exec(migration); ok('migration executes', true) } catch (e) { ok('migration executes', false, e.message); process.exit(1) }
try { await db.exec(migration); ok('migration is re-runnable', true) } catch (e) { ok('migration is re-runnable', false, e.message) }
try { await db.exec(readFileSync(`${ROOT}/supabase/seed.sql`, 'utf8')); ok('seed executes', true) } catch (e) { ok('seed executes', false, e.message); process.exit(1) }

const ID = async (email) => (await db.query(`select id from auth.users where email = $1`, [email])).rows[0].id
const U = {
  admin: await ID('admin@demo.boardinghub.ph'), ll: await ID('landlord@demo.boardinghub.ph'), ll2: await ID('landlord2@demo.boardinghub.ph'),
  andrea: await ID('tenant@demo.boardinghub.ph'), paolo: await ID('tenant2@demo.boardinghub.ph'), miguel: await ID('tenant3@demo.boardinghub.ph'), carla: await ID('tenant4@demo.boardinghub.ph'),
}
const as = async (who, sql, params = []) => {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${who ? U[who] : ''}', false); set role ${who ? 'authenticated' : 'anon'};`)
  try { return await db.query(sql, params) } finally { await db.exec('reset role') }
}
const expectErr = async (name, who, sql, re, params) => {
  try { await as(who, sql, params); ok(name, false, 'no error raised') } catch (e) { ok(name, re.test(e.message), e.message) }
}
const one = async (sql, params) => (await db.query(sql, params)).rows[0]

// --- seed sanity
ok('profiles created with assigned roles', (await one(`select count(*)::int c from profiles where role='admin'`)).c === 1)
ok('occupied/held match tenancies & approvals', (await one(`select count(*)::int c from rooms r where occupied <> (select count(*) from tenancies t where t.room_id=r.id and status='active') or held <> (select count(*) from reservations x where x.room_id=r.id and status='approved')`)).c === 0)

// --- signup cannot self-assign admin
await db.query(`insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'hacker@test.ph', '{"role":"admin","full_name":"H"}')`)
ok('signup with role=admin becomes tenant', (await one(`select role from profiles where email='hacker@test.ph'`)).role === 'tenant')

// --- anon (guest)
ok('guest sees 6 published listings', (await as(null, `select count(*)::int c from properties`)).rows[0].c === 6)
ok('guest sees rooms of published listings', (await as(null, `select count(*)::int c from rooms`)).rows[0].c === 14)
ok('guest sees no reservations', (await as(null, `select count(*)::int c from reservations`)).rows[0].c === 0)
ok('guest sees no profiles', (await as(null, `select count(*)::int c from profiles`)).rows[0].c === 0)
ok('guest sees no payments', (await as(null, `select count(*)::int c from payments`)).rows[0].c === 0)
await expectErr('guest cannot call RPCs', null, `select create_reservation(gen_random_uuid(), current_date, '09170000000')`, /permission denied/)

// --- tenant isolation & privilege escalation
ok('tenant sees only own bills', (await as('andrea', `select count(*)::int c from rental_bills`)).rows[0].c === 3)
ok('tenant sees only own profile', (await as('andrea', `select count(*)::int c from profiles`)).rows[0].c === 1)
await expectErr('tenant cannot promote own role', 'andrea', `update profiles set role='admin' where id=auth.uid()`, /permission denied/)
ok('tenant can update own name/phone', (await as('andrea', `update profiles set full_name='Andrea S (Demo)' where id=auth.uid() returning id`)).rows.length === 1)
await expectErr('tenant cannot insert reservations directly', 'andrea', `insert into reservations (tenant_id, room_id, property_id, move_in_date, contact_phone) select auth.uid(), id, property_id, current_date, '09170000000' from rooms limit 1`, /permission denied/)
await expectErr('tenant cannot edit room counters', 'andrea', `update rooms set held = 0`, /permission denied/)
await expectErr('tenant cannot read admin stats', 'andrea', `select admin_stats()`, /not allowed/)
await expectErr('tenant cannot call _notify', 'andrea', `select _notify(auth.uid(), 'x', 'y', null)`, /permission denied/)

// --- landlord
const r201 = (await one(`select id from rooms where room_number='201'`)).id
const r101 = (await one(`select id from rooms where room_number='101'`)).id
await expectErr('landlord cannot edit occupied/held', 'll', `update rooms set occupied = 0 where id = $1`, /permission denied/, [r201])
await expectErr('landlord cannot publish own listing directly', 'll', `update properties set status='published'`, /permission denied/)
await expectErr('landlord cannot shrink capacity below occupied+held', 'll', `update rooms set capacity = 0 where id = $1`, /rooms_no_overbooking|capacity_check|check constraint/, [r201])
ok('landlord2 cannot see landlord1 reservations', (await as('ll2', `select count(*)::int c from reservations where property_id in (select id from properties where landlord_id = '${U.ll}')`)).rows[0].c === 0)
const pendingRes = (await one(`select id from reservations where status='pending'`)).id
await expectErr("landlord2 cannot approve landlord1's request", 'll2', `select approve_reservation($1)`, /Reservation not found/, [pendingRes])

// --- reservation capacity flow
await expectErr('reserve full room rejected', 'miguel', `select create_reservation($1, current_date + 3, '09211234505')`, /fully booked/, [r201])
await expectErr('duplicate active request rejected', 'miguel', `select create_reservation($1, current_date + 3, '09211234505')`, /already have an active request/, [r101])
await db.query(`insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'second@test.ph', '{"role":"tenant","full_name":"Second"}')`)
U.second = await ID('second@test.ph')
const res2 = (await as('second', `select create_reservation($1, current_date + 5, '09170000001') id`, [r101])).rows[0].id
ok('tenant creates reservation via RPC', !!res2)
await as('ll', `select approve_reservation($1)`, [pendingRes])
ok('approve holds a space', (await one(`select held from rooms where id=$1`, [r101])).held === 1)
await expectErr('second approval blocked (overbooking)', 'll', `select approve_reservation($1)`, /No available space/, [res2])
await as('second', `select cancel_reservation($1)`, [res2])
await as('miguel', `select cancel_reservation($1)`, [pendingRes])
ok('cancel releases the hold', (await one(`select held from rooms where id=$1`, [r101])).held === 0)

const carlaRes = (await one(`select id from reservations where status='approved'`)).id
const tid = (await as('ll', `select confirm_move_in($1) id`, [carlaRes])).rows[0].id
const rr = await one(`select held, occupied from rooms where id=$1`, [r201])
ok('move-in converts hold → occupied (no double count)', rr.held === 0 && rr.occupied === 1, JSON.stringify(rr))
await expectErr('move-in cannot repeat', 'll', `select confirm_move_in($1)`, /Only approved/, [carlaRes])
ok('carla can now see the tenancy', (await as('carla', `select count(*)::int c from tenancies where status='active'`)).rows[0].c === 1)

// --- bills & payments
await as('ll', `select create_bill($1, date_trunc('month', current_date)::date, 4500, current_date + 5)`, [tid])
await expectErr('duplicate monthly bill rejected', 'll', `select create_bill($1, current_date, 4500, current_date + 5)`, /already exists/, [tid])
const bill = (await one(`select id from rental_bills where tenancy_id=$1`, [tid])).id
await expectErr('payment must be positive', 'carla', `select submit_payment($1, 0, 'gcash', 'REF')`, /greater than zero/, [bill])
await expectErr('non-cash needs reference', 'carla', `select submit_payment($1, 100, 'gcash')`, /reference number/, [bill])
await expectErr("proof path must be in tenant's folder", 'carla', `select submit_payment($1, 100, 'gcash', 'R', 'someoneelse/x.jpg')`, /Invalid proof/, [bill])
const p1 = (await as('carla', `select submit_payment($1, 2000, 'gcash', 'GC1', $2) id`, [bill, `${U.carla}/a.jpg`])).rows[0].id
await expectErr('overpayment incl. pending rejected', 'carla', `select submit_payment($1, 2600, 'maya', 'M1')`, /exceeds/, [bill])
ok('pending payment does not reduce balance', (await one(`select amount_paid::float a from rental_bills where id=$1`, [bill])).a === 0)
await as('ll', `select verify_payment($1)`, [p1])
await expectErr('duplicate verification rejected', 'll', `select verify_payment($1)`, /already been processed/, [p1])
let b = await one(`select amount_paid::float a, status from rental_bills where id=$1`, [bill])
ok('partial verified → partially_paid', b.a === 2000 && b.status === 'partially_paid', JSON.stringify(b))
await as('ll', `select record_payment($1, 2500, 'cash')`, [bill])
b = await one(`select amount_paid::float a, status from rental_bills where id=$1`, [bill])
ok('cash recorded → paid', b.a === 4500 && b.status === 'paid', JSON.stringify(b))
await expectErr('payment cannot exceed bill', 'll', `select record_payment($1, 1, 'cash')`, /exceeds/, [bill])

// --- maintenance
await expectErr('no-room tenant cannot file maintenance', 'miguel', `select create_maintenance('water', 'No water at all today')`, /active room/)
const m = (await as('carla', `select create_maintenance('water', 'No water at all today') id`)).rows[0].id
await as('ll', `select update_maintenance($1, 'in_progress', 'Checking pump')`, [m])
ok('tenant sees landlord update', (await as('carla', `select status from maintenance_requests where id=$1`, [m])).rows[0].status === 'in_progress')
ok('tenant notified', (await as('carla', `select count(*)::int c from notifications`)).rows[0].c >= 3)
ok("tenant cannot read others' notifications", (await as('carla', `select count(*)::int c from notifications where user_id <> auth.uid()`)).rows[0].c === 0)

await as('ll', `select end_tenancy($1)`, [tid])
ok('ending tenancy releases space', (await one(`select occupied from rooms where id=$1`, [r201])).occupied === 0)

// --- storage policies
ok('tenant uploads proof to own folder', (await as('carla', `insert into storage.objects (bucket_id, name) values ('payment-proofs', $1) returning id`, [`${U.carla}/b.jpg`])).rows.length === 1)
await expectErr("tenant cannot upload into another user's folder", 'carla', `insert into storage.objects (bucket_id, name) values ('payment-proofs', $1)`, /row-level security/, [`${U.andrea}/x.jpg`])
await db.query(`insert into storage.objects (bucket_id, name) values ('payment-proofs', $1)`, [`${U.carla}/a.jpg`])
ok('landlord can read proof for own property', (await as('ll', `select count(*)::int c from storage.objects where name=$1`, [`${U.carla}/a.jpg`])).rows[0].c === 1)
ok('other landlord cannot read that proof', (await as('ll2', `select count(*)::int c from storage.objects where name=$1`, [`${U.carla}/a.jpg`])).rows[0].c === 0)

// --- admin
const stats = (await as('admin', `select admin_stats() s`)).rows[0].s
ok('admin stats', stats.published === 6 && stats.landlords === 2, JSON.stringify(stats))
const prop = (await one(`select id from properties limit 1`)).id
await as('admin', `select set_property_status($1, 'unpublished', 'Inappropriate photos')`, [prop])
ok('unpublished listing hidden from guests', (await as(null, `select count(*)::int c from properties`)).rows[0].c === 5)
await expectErr('landlord cannot republish', 'll', `select set_property_status($1, 'published')`, /Only administrators|not found/, [prop])
await as('admin', `select admin_update_user($1, 'landlord', null)`, [U.miguel])
ok('admin changes role', (await one(`select role from profiles where id=$1`, [U.miguel])).role === 'landlord')
await expectErr('admin cannot change own account', 'admin', `select admin_update_user($1, 'tenant', null)`, /own account/, [U.admin])
await as('admin', `select admin_update_user($1, null, 'suspended')`, [U.paolo])
await expectErr('suspended user blocked from RPCs', 'paolo', `select create_maintenance('water', 'Water leak in room')`, /not allowed/)

console.log(`\n${pass} passed, ${failN} failed`)
process.exit(failN ? 1 : 0)
