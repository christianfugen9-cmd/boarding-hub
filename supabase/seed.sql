-- Boarding Hub FICTIONAL demo seed (generated 2026-11-30).
-- Run order in the Supabase SQL Editor:
--   1) migrations/0001_boarding_hub.sql  2) migrations/0002_transfers_moveouts.sql
--   3) cleanup_old_demo.sql (only if the OLD demo data was loaded before)  4) this file
-- Demo password for every demo account: Demo1234!
-- Safe to re-run: existing rows are skipped. Accounts whose email already exists are not touched.

-- 1) Demo auth users (the on_auth_user_created trigger creates their profiles)
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
select '00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'admin@demo.boardinghub.ph', crypt('Demo1234!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Platform Admin (Demo)","phone":"09170000001","role":"tenant"}'::jsonb, now(), now(), '', '', '', ''
where not exists (select 1 from auth.users where id = 'a0000000-0000-4000-8000-000000000001' or email = 'admin@demo.boardinghub.ph');
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', jsonb_build_object('sub', 'a0000000-0000-4000-8000-000000000001', 'email', 'admin@demo.boardinghub.ph'), 'email', now(), now(), now()
where exists (select 1 from auth.users where id = 'a0000000-0000-4000-8000-000000000001')
on conflict do nothing;
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
select '00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000101', 'authenticated', 'authenticated', 'dapitanlandlord@demo.com', crypt('Demo1234!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Dapitan Landlord","phone":"09170001001","role":"landlord"}'::jsonb, now(), now(), '', '', '', ''
where not exists (select 1 from auth.users where id = 'a0000000-0000-4000-8000-000000000101' or email = 'dapitanlandlord@demo.com');
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), 'a0000000-0000-4000-8000-000000000101', 'a0000000-0000-4000-8000-000000000101', jsonb_build_object('sub', 'a0000000-0000-4000-8000-000000000101', 'email', 'dapitanlandlord@demo.com'), 'email', now(), now(), now()
where exists (select 1 from auth.users where id = 'a0000000-0000-4000-8000-000000000101')
on conflict do nothing;
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
select '00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000102', 'authenticated', 'authenticated', 'dipologlandlord@demo.com', crypt('Demo1234!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Dipolog Landlord","phone":"09170002002","role":"landlord"}'::jsonb, now(), now(), '', '', '', ''
where not exists (select 1 from auth.users where id = 'a0000000-0000-4000-8000-000000000102' or email = 'dipologlandlord@demo.com');
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), 'a0000000-0000-4000-8000-000000000102', 'a0000000-0000-4000-8000-000000000102', jsonb_build_object('sub', 'a0000000-0000-4000-8000-000000000102', 'email', 'dipologlandlord@demo.com'), 'email', now(), now(), now()
where exists (select 1 from auth.users where id = 'a0000000-0000-4000-8000-000000000102')
on conflict do nothing;
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
select '00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000103', 'authenticated', 'authenticated', 'tenant1@demo.com', crypt('Demo1234!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Tenant 1","phone":"09170003003","role":"tenant"}'::jsonb, now(), now(), '', '', '', ''
where not exists (select 1 from auth.users where id = 'a0000000-0000-4000-8000-000000000103' or email = 'tenant1@demo.com');
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), 'a0000000-0000-4000-8000-000000000103', 'a0000000-0000-4000-8000-000000000103', jsonb_build_object('sub', 'a0000000-0000-4000-8000-000000000103', 'email', 'tenant1@demo.com'), 'email', now(), now(), now()
where exists (select 1 from auth.users where id = 'a0000000-0000-4000-8000-000000000103')
on conflict do nothing;
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
select '00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000104', 'authenticated', 'authenticated', 'tenant2@demo.com', crypt('Demo1234!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Tenant 2","phone":"09170004004","role":"tenant"}'::jsonb, now(), now(), '', '', '', ''
where not exists (select 1 from auth.users where id = 'a0000000-0000-4000-8000-000000000104' or email = 'tenant2@demo.com');
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), 'a0000000-0000-4000-8000-000000000104', 'a0000000-0000-4000-8000-000000000104', jsonb_build_object('sub', 'a0000000-0000-4000-8000-000000000104', 'email', 'tenant2@demo.com'), 'email', now(), now(), now()
where exists (select 1 from auth.users where id = 'a0000000-0000-4000-8000-000000000104')
on conflict do nothing;

-- 2) Roles and public landlord contact are assigned here by the database owner (never by the client)
update public.profiles set role = 'admin', is_demo = true, public_phone = null, public_email = null where id = 'a0000000-0000-4000-8000-000000000001';
update public.profiles set role = 'landlord', is_demo = true, public_phone = '09170001001', public_email = 'dapitanlandlord@demo.com' where id = 'a0000000-0000-4000-8000-000000000101';
update public.profiles set role = 'landlord', is_demo = true, public_phone = '09170002002', public_email = 'dipologlandlord@demo.com' where id = 'a0000000-0000-4000-8000-000000000102';
update public.profiles set role = 'tenant', is_demo = true, public_phone = null, public_email = null where id = 'a0000000-0000-4000-8000-000000000103';
update public.profiles set role = 'tenant', is_demo = true, public_phone = null, public_email = null where id = 'a0000000-0000-4000-8000-000000000104';

-- 3) Listings and operations data
insert into public.properties (id, landlord_id, name, address, city, description, amenities, house_rules, status, is_demo, created_at) values
  ('b0000000-0000-4000-8000-000000000101', 'a0000000-0000-4000-8000-000000000101', 'Dapitan City Boarding House', 'Purok 2, Brgy. Potol, Dapitan City, Zamboanga del Norte 7101', 'Dapitan City', 'A clean, quiet boarding house near the Dapitan coastline and a short ride from the city plaza and schools. Bright rooms, a breezy common lounge, and a caretaker on site.', array['Wi-Fi', 'Electric fan', 'Shared bathroom', 'Kitchen access', 'Laundry area', 'CCTV', 'Water included']::text[], 'Quiet hours from 10:00 PM to 6:00 AM.
No smoking inside the building.
Visitors allowed in the lounge until 8:00 PM.
Shared kitchen must be cleaned after use.', 'published', true, '2026-08-12T03:33:26.184Z'),
  ('b0000000-0000-4000-8000-000000000102', 'a0000000-0000-4000-8000-000000000102', 'Dipolog City Boarding House', 'Purok 3, Brgy. Miputak, Dipolog City, Zamboanga del Norte 7100', 'Dipolog City', 'A modern boarding house a short walk from schools and the Dipolog city proper. Air-conditioned options, fast Wi-Fi, and a shared study area for students and young professionals.', array['Wi-Fi', 'Air conditioning', 'Shared bathroom', 'Study area', 'CCTV', 'Near school', 'Laundry area']::text[], 'Curfew at 11:00 PM on weekdays.
Cooking allowed in the shared kitchen only.
No pets.
Keep common areas clean.', 'published', true, '2026-08-22T03:33:26.184Z')
on conflict (id) do nothing;
insert into public.property_images (id, property_id, url, sort_order) values
  ('c0000000-0000-4000-8000-000000000101', 'b0000000-0000-4000-8000-000000000101', 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=1200&q=70', 0),
  ('c0000000-0000-4000-8000-000000000102', 'b0000000-0000-4000-8000-000000000101', 'https://images.unsplash.com/photo-1540518614846-7eded433c457?auto=format&fit=crop&w=1200&q=70', 1),
  ('c0000000-0000-4000-8000-000000000103', 'b0000000-0000-4000-8000-000000000101', 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=1200&q=70', 2),
  ('c0000000-0000-4000-8000-000000000104', 'b0000000-0000-4000-8000-000000000101', 'https://images.unsplash.com/photo-1570129477492-45c003edd2be?auto=format&fit=crop&w=1200&q=70', 3),
  ('c0000000-0000-4000-8000-000000000105', 'b0000000-0000-4000-8000-000000000102', 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=70', 0),
  ('c0000000-0000-4000-8000-000000000106', 'b0000000-0000-4000-8000-000000000102', 'https://images.unsplash.com/photo-1505691938895-1758d7feb511?auto=format&fit=crop&w=1200&q=70', 1),
  ('c0000000-0000-4000-8000-000000000107', 'b0000000-0000-4000-8000-000000000102', 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=70', 2),
  ('c0000000-0000-4000-8000-000000000108', 'b0000000-0000-4000-8000-000000000102', 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=70', 3)
on conflict (id) do nothing;
insert into public.rooms (id, property_id, room_number, room_type, monthly_rent, capacity, occupied, held, description) values
  ('d0000000-0000-4000-8000-000000000101', 'b0000000-0000-4000-8000-000000000101', '101', 'single', 3000, 1, 1, 0, 'Private single room with study desk, facing the garden.'),
  ('d0000000-0000-4000-8000-000000000102', 'b0000000-0000-4000-8000-000000000101', '102', 'shared', 2300, 2, 0, 0, 'Two-person room with individual cabinets.'),
  ('d0000000-0000-4000-8000-000000000103', 'b0000000-0000-4000-8000-000000000101', '103', 'bedspace', 1500, 4, 0, 0, 'Four-bed room with lockers and fans.'),
  ('d0000000-0000-4000-8000-000000000104', 'b0000000-0000-4000-8000-000000000101', '104', 'studio', 6000, 2, 0, 0, 'Studio with private bathroom and kitchenette.'),
  ('d0000000-0000-4000-8000-000000000105', 'b0000000-0000-4000-8000-000000000102', '201', 'single', 3500, 1, 1, 0, 'Air-conditioned single room with study desk.'),
  ('d0000000-0000-4000-8000-000000000106', 'b0000000-0000-4000-8000-000000000102', '202', 'shared', 2500, 2, 0, 0, 'Shared room for two with built-in closet.'),
  ('d0000000-0000-4000-8000-000000000107', 'b0000000-0000-4000-8000-000000000102', '203', 'bedspace', 1800, 4, 0, 0, 'Four-bed room with study tables.'),
  ('d0000000-0000-4000-8000-000000000108', 'b0000000-0000-4000-8000-000000000102', '204', 'studio', 6500, 2, 0, 0, 'Studio with private bathroom and balcony.')
on conflict (id) do nothing;
insert into public.reservations (id, tenant_id, room_id, property_id, move_in_date, contact_phone, message, status, landlord_remarks, created_at) values
  ('f0000000-0000-4000-8000-000000000101', 'a0000000-0000-4000-8000-000000000103', 'd0000000-0000-4000-8000-000000000101', 'b0000000-0000-4000-8000-000000000101', '2026-09-01', '09170003003', 'Hello! I am a student looking for a quiet room.', 'completed', null, '2026-09-11T03:33:26.329Z'),
  ('f0000000-0000-4000-8000-000000000102', 'a0000000-0000-4000-8000-000000000104', 'd0000000-0000-4000-8000-000000000105', 'b0000000-0000-4000-8000-000000000102', '2026-10-01', '09170004004', null, 'completed', null, '2026-10-11T03:33:26.329Z')
on conflict (id) do nothing;
insert into public.tenancies (id, tenant_id, room_id, property_id, reservation_id, monthly_rent, start_date, status, created_at) values
  ('e0000000-0000-4000-8000-000000000101', 'a0000000-0000-4000-8000-000000000103', 'd0000000-0000-4000-8000-000000000101', 'b0000000-0000-4000-8000-000000000101', 'f0000000-0000-4000-8000-000000000101', 3000, '2026-09-01', 'active', '2026-09-21T03:33:26.329Z'),
  ('e0000000-0000-4000-8000-000000000102', 'a0000000-0000-4000-8000-000000000104', 'd0000000-0000-4000-8000-000000000105', 'b0000000-0000-4000-8000-000000000102', 'f0000000-0000-4000-8000-000000000102', 3500, '2026-10-01', 'active', '2026-10-21T03:33:26.329Z')
on conflict (id) do nothing;
insert into public.rental_bills (id, tenancy_id, tenant_id, property_id, billing_month, amount, amount_paid, due_date, status, created_at) values
  ('90000000-0000-4000-8000-000000000101', 'e0000000-0000-4000-8000-000000000101', 'a0000000-0000-4000-8000-000000000103', 'b0000000-0000-4000-8000-000000000101', '2026-09-01', 3000, 3000, '2026-09-05', 'paid', '2026-09-01T03:33:26.330Z'),
  ('90000000-0000-4000-8000-000000000102', 'e0000000-0000-4000-8000-000000000101', 'a0000000-0000-4000-8000-000000000103', 'b0000000-0000-4000-8000-000000000101', '2026-10-01', 3000, 3000, '2026-10-05', 'paid', '2026-10-01T03:33:26.330Z'),
  ('90000000-0000-4000-8000-000000000103', 'e0000000-0000-4000-8000-000000000101', 'a0000000-0000-4000-8000-000000000103', 'b0000000-0000-4000-8000-000000000101', '2026-11-01', 3000, 1000, '2026-11-05', 'partially_paid', '2026-10-31T03:33:26.330Z'),
  ('90000000-0000-4000-8000-000000000104', 'e0000000-0000-4000-8000-000000000102', 'a0000000-0000-4000-8000-000000000104', 'b0000000-0000-4000-8000-000000000102', '2026-10-01', 3500, 3500, '2026-10-05', 'paid', '2026-10-01T03:33:26.331Z'),
  ('90000000-0000-4000-8000-000000000105', 'e0000000-0000-4000-8000-000000000102', 'a0000000-0000-4000-8000-000000000104', 'b0000000-0000-4000-8000-000000000102', '2026-11-01', 3500, 0, '2026-11-05', 'unpaid', '2026-10-31T03:33:26.331Z')
on conflict (id) do nothing;
insert into public.payments (id, bill_id, tenant_id, property_id, amount, method, reference_no, status, verified_at, created_at) values
  ('80000000-0000-4000-8000-000000000101', '90000000-0000-4000-8000-000000000101', 'a0000000-0000-4000-8000-000000000103', 'b0000000-0000-4000-8000-000000000101', 3000, 'gcash', 'DEMO-GC-100231', 'verified', '2026-09-30T03:33:26.331Z', '2026-09-29T03:33:26.331Z'),
  ('80000000-0000-4000-8000-000000000102', '90000000-0000-4000-8000-000000000102', 'a0000000-0000-4000-8000-000000000103', 'b0000000-0000-4000-8000-000000000101', 3000, 'cash', null, 'verified', '2026-10-30T03:33:26.331Z', '2026-10-29T03:33:26.331Z'),
  ('80000000-0000-4000-8000-000000000103', '90000000-0000-4000-8000-000000000103', 'a0000000-0000-4000-8000-000000000103', 'b0000000-0000-4000-8000-000000000101', 1000, 'maya', 'DEMO-MY-552190', 'verified', '2026-11-25T03:33:26.331Z', '2026-11-24T03:33:26.331Z'),
  ('80000000-0000-4000-8000-000000000104', '90000000-0000-4000-8000-000000000103', 'a0000000-0000-4000-8000-000000000103', 'b0000000-0000-4000-8000-000000000101', 1000, 'gcash', 'DEMO-GC-118842', 'pending', null, '2026-11-29T03:33:26.331Z'),
  ('80000000-0000-4000-8000-000000000105', '90000000-0000-4000-8000-000000000104', 'a0000000-0000-4000-8000-000000000104', 'b0000000-0000-4000-8000-000000000102', 3500, 'bank_transfer', 'DEMO-BT-77310', 'verified', '2026-11-01T03:33:26.331Z', '2026-10-31T03:33:26.331Z')
on conflict (id) do nothing;
insert into public.maintenance_requests (id, tenancy_id, tenant_id, property_id, room_id, category, description, status, landlord_remarks, created_at) values
  ('70000000-0000-4000-8000-000000000101', 'e0000000-0000-4000-8000-000000000101', 'a0000000-0000-4000-8000-000000000103', 'b0000000-0000-4000-8000-000000000101', 'd0000000-0000-4000-8000-000000000101', 'internet', 'Wi-Fi signal is very weak in Room 101 during the evening.', 'in_progress', 'Technician scheduled to install a repeater this week.', '2026-11-26T03:33:26.331Z'),
  ('70000000-0000-4000-8000-000000000102', 'e0000000-0000-4000-8000-000000000102', 'a0000000-0000-4000-8000-000000000104', 'b0000000-0000-4000-8000-000000000102', 'd0000000-0000-4000-8000-000000000105', 'plumbing', 'Leaking faucet in the shared bathroom.', 'pending', null, '2026-11-29T03:33:26.331Z')
on conflict (id) do nothing;
insert into public.notifications (id, user_id, title, body, link, is_read, created_at) values
  ('60000000-0000-4000-8000-000000000101', 'a0000000-0000-4000-8000-000000000103', 'Payment verified', 'Your ₱1,000 Maya payment was verified.', '/tenant/payments', false, '2026-11-25T03:33:26.331Z'),
  ('60000000-0000-4000-8000-000000000102', 'a0000000-0000-4000-8000-000000000103', 'Maintenance update', 'Your internet request is now In progress.', '/tenant/maintenance', false, '2026-11-28T03:33:26.331Z'),
  ('60000000-0000-4000-8000-000000000103', 'a0000000-0000-4000-8000-000000000101', 'Payment submitted', 'Tenant 1 submitted a ₱1,000 GCash payment for verification.', '/landlord/payments', false, '2026-11-29T03:33:26.331Z'),
  ('60000000-0000-4000-8000-000000000104', 'a0000000-0000-4000-8000-000000000102', 'New maintenance request', 'Tenant 2 reported a plumbing concern.', '/landlord/maintenance', false, '2026-11-29T03:33:26.331Z')
on conflict (id) do nothing;
