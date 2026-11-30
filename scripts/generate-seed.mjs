// Generates supabase/seed.sql from the shared FICTIONAL demo dataset.
// Usage: npm run seed:sql   (dates are relative to the day you run it)
import { writeFileSync } from 'node:fs'
import { buildDemoData, DEMO_PASSWORD } from '../src/services/demoData.js'

const d = buildDemoData()
const lit = (v) => {
  if (v === null || v === undefined) return 'null'
  if (typeof v === 'number' || typeof v === 'boolean') return String(v)
  if (Array.isArray(v)) return `array[${v.map(lit).join(', ')}]::text[]`
  return `'${String(v).replace(/'/g, "''")}'`
}
const insert = (table, rows, cols) =>
  `insert into public.${table} (${cols.join(', ')}) values\n` +
  rows.map((r) => `  (${cols.map((c) => lit(r[c])).join(', ')})`).join(',\n') +
  `\non conflict (id) do nothing;\n`

let sql = `-- Boarding Hub FICTIONAL demo seed (generated ${new Date().toISOString().slice(0, 10)}).
-- Run order in the Supabase SQL Editor:
--   1) migrations/0001_boarding_hub.sql  2) migrations/0002_transfers_moveouts.sql
--   3) cleanup_old_demo.sql (only if the OLD demo data was loaded before)  4) this file
-- Demo password for every demo account: ${DEMO_PASSWORD}
-- Safe to re-run: existing rows are skipped. Accounts whose email already exists are not touched.

-- 1) Demo auth users (the on_auth_user_created trigger creates their profiles)
`
for (const u of d.users) {
  const meta = JSON.stringify({ full_name: u.full_name, phone: u.phone, role: u.role === 'admin' ? 'tenant' : u.role })
  sql += `insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
select '00000000-0000-0000-0000-000000000000', ${lit(u.id)}, 'authenticated', 'authenticated', ${lit(u.email)}, crypt(${lit(DEMO_PASSWORD)}, gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', ${lit(meta)}::jsonb, now(), now(), '', '', '', ''
where not exists (select 1 from auth.users where id = ${lit(u.id)} or email = ${lit(u.email)});
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), ${lit(u.id)}, ${lit(u.id)}, jsonb_build_object('sub', ${lit(u.id)}, 'email', ${lit(u.email)}), 'email', now(), now(), now()
where exists (select 1 from auth.users where id = ${lit(u.id)})
on conflict do nothing;
`
}
sql += `\n-- 2) Roles and public landlord contact are assigned here by the database owner (never by the client)\n`
for (const u of d.users) sql += `update public.profiles set role = ${lit(u.role)}, is_demo = true, public_phone = ${lit(u.public_phone)}, public_email = ${lit(u.public_email)} where id = ${lit(u.id)};\n`

sql += '\n-- 3) Listings and operations data\n'
sql += insert('properties', d.properties, ['id', 'landlord_id', 'name', 'address', 'city', 'description', 'amenities', 'house_rules', 'status', 'is_demo', 'created_at'])
sql += insert('property_images', d.property_images, ['id', 'property_id', 'url', 'sort_order'])
sql += insert('rooms', d.rooms, ['id', 'property_id', 'room_number', 'room_type', 'monthly_rent', 'capacity', 'occupied', 'held', 'description'])
sql += insert('reservations', d.reservations, ['id', 'tenant_id', 'room_id', 'property_id', 'move_in_date', 'contact_phone', 'message', 'status', 'landlord_remarks', 'created_at'])
sql += insert('tenancies', d.tenancies, ['id', 'tenant_id', 'room_id', 'property_id', 'reservation_id', 'monthly_rent', 'start_date', 'status', 'created_at'])
sql += insert('rental_bills', d.rental_bills, ['id', 'tenancy_id', 'tenant_id', 'property_id', 'billing_month', 'amount', 'amount_paid', 'due_date', 'status', 'created_at'])
sql += insert('payments', d.payments, ['id', 'bill_id', 'tenant_id', 'property_id', 'amount', 'method', 'reference_no', 'status', 'verified_at', 'created_at'])
sql += insert('maintenance_requests', d.maintenance_requests, ['id', 'tenancy_id', 'tenant_id', 'property_id', 'room_id', 'category', 'description', 'status', 'landlord_remarks', 'created_at'])
sql += insert('notifications', d.notifications, ['id', 'user_id', 'title', 'body', 'link', 'is_read', 'created_at'])

writeFileSync('supabase/seed.sql', sql)
console.log('✓ supabase/seed.sql written')
