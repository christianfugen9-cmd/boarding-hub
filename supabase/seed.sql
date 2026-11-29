-- Boarding Hub FICTIONAL demo seed (generated 2026-11-29).
-- Run AFTER migrations/0001_boarding_hub.sql in the Supabase SQL Editor.
-- Demo password for every account: Demo1234!
-- Remove for production: delete from auth.users where email like '%@demo.boardinghub.ph';

-- 1) Demo auth users (the on_auth_user_created trigger creates their profiles)
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
values ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'admin@demo.boardinghub.ph', crypt('Demo1234!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Platform Admin (Demo)","phone":"09170000001","role":"tenant"}'::jsonb, now(), now(), '', '', '', '')
on conflict (id) do nothing;
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (gen_random_uuid(), 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', jsonb_build_object('sub', 'a0000000-0000-4000-8000-000000000001', 'email', 'admin@demo.boardinghub.ph'), 'email', now(), now(), now())
on conflict do nothing;
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
values ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'landlord@demo.boardinghub.ph', crypt('Demo1234!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Ramon Villanueva (Demo)","phone":"09171234501","role":"landlord"}'::jsonb, now(), now(), '', '', '', '')
on conflict (id) do nothing;
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (gen_random_uuid(), 'a0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000002', jsonb_build_object('sub', 'a0000000-0000-4000-8000-000000000002', 'email', 'landlord@demo.boardinghub.ph'), 'email', now(), now(), now())
on conflict do nothing;
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
values ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'landlord2@demo.boardinghub.ph', crypt('Demo1234!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Teresita Ocampo (Demo)","phone":"09181234502","role":"landlord"}'::jsonb, now(), now(), '', '', '', '')
on conflict (id) do nothing;
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (gen_random_uuid(), 'a0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000003', jsonb_build_object('sub', 'a0000000-0000-4000-8000-000000000003', 'email', 'landlord2@demo.boardinghub.ph'), 'email', now(), now(), now())
on conflict do nothing;
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
values ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'tenant@demo.boardinghub.ph', crypt('Demo1234!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Andrea Santos (Demo)","phone":"09191234503","role":"tenant"}'::jsonb, now(), now(), '', '', '', '')
on conflict (id) do nothing;
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (gen_random_uuid(), 'a0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000004', jsonb_build_object('sub', 'a0000000-0000-4000-8000-000000000004', 'email', 'tenant@demo.boardinghub.ph'), 'email', now(), now(), now())
on conflict do nothing;
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
values ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'tenant2@demo.boardinghub.ph', crypt('Demo1234!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Paolo Lim (Demo)","phone":"09201234504","role":"tenant"}'::jsonb, now(), now(), '', '', '', '')
on conflict (id) do nothing;
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (gen_random_uuid(), 'a0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000005', jsonb_build_object('sub', 'a0000000-0000-4000-8000-000000000005', 'email', 'tenant2@demo.boardinghub.ph'), 'email', now(), now(), now())
on conflict do nothing;
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
values ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'tenant3@demo.boardinghub.ph', crypt('Demo1234!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Miguel Reyes (Demo)","phone":"09211234505","role":"tenant"}'::jsonb, now(), now(), '', '', '', '')
on conflict (id) do nothing;
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (gen_random_uuid(), 'a0000000-0000-4000-8000-000000000006', 'a0000000-0000-4000-8000-000000000006', jsonb_build_object('sub', 'a0000000-0000-4000-8000-000000000006', 'email', 'tenant3@demo.boardinghub.ph'), 'email', now(), now(), now())
on conflict do nothing;
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
values ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000007', 'authenticated', 'authenticated', 'tenant4@demo.boardinghub.ph', crypt('Demo1234!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Carla Mendoza (Demo)","phone":"09221234506","role":"tenant"}'::jsonb, now(), now(), '', '', '', '')
on conflict (id) do nothing;
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (gen_random_uuid(), 'a0000000-0000-4000-8000-000000000007', 'a0000000-0000-4000-8000-000000000007', jsonb_build_object('sub', 'a0000000-0000-4000-8000-000000000007', 'email', 'tenant4@demo.boardinghub.ph'), 'email', now(), now(), now())
on conflict do nothing;

-- 2) Roles are assigned here by the database owner (never by the client)
update public.profiles set role = 'admin', is_demo = true where id = 'a0000000-0000-4000-8000-000000000001';
update public.profiles set role = 'landlord', is_demo = true where id = 'a0000000-0000-4000-8000-000000000002';
update public.profiles set role = 'landlord', is_demo = true where id = 'a0000000-0000-4000-8000-000000000003';
update public.profiles set role = 'tenant', is_demo = true where id = 'a0000000-0000-4000-8000-000000000004';
update public.profiles set role = 'tenant', is_demo = true where id = 'a0000000-0000-4000-8000-000000000005';
update public.profiles set role = 'tenant', is_demo = true where id = 'a0000000-0000-4000-8000-000000000006';
update public.profiles set role = 'tenant', is_demo = true where id = 'a0000000-0000-4000-8000-000000000007';

-- 3) Listings and operations data
insert into public.properties (id, landlord_id, name, address, city, description, contact_phone, contact_email, amenities, house_rules, status, is_demo, created_at) values
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002', 'Casa Verde Boarding House', 'Purok 3, Brgy. Miputak, Dipolog City, Zamboanga del Norte', 'Dipolog City', 'A quiet, well-kept boarding house a short walk from schools and the city proper. Bright rooms, a shared study area and a caretaker on site.', '09171234501', 'casaverde@demo.boardinghub.ph', array['Wi-Fi', 'Electric fan', 'Shared bathroom', 'Study area', 'CCTV', 'Water included', 'Near school']::text[], 'Quiet hours from 10:00 PM to 6:00 AM.
No smoking inside the building.
Visitors allowed in the lobby until 8:00 PM.
Keep common areas clean.', 'published', true, '2026-08-11T18:00:51.186Z'),
  ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000002', 'Sunrise Student Residences', 'Lot 12, Brgy. Turno, Dipolog City, Zamboanga del Norte', 'Dipolog City', 'Modern student residence with air-conditioned rooms, fast Wi-Fi and a shared kitchen. Ideal for college students who want comfort and focus.', '09171234501', 'sunrise@demo.boardinghub.ph', array['Wi-Fi', 'Air conditioning', 'Kitchen access', 'Laundry area', 'Study area', 'CCTV']::text[], 'Curfew at 11:00 PM on weekdays.
Cooking allowed in the shared kitchen only.
No pets.', 'published', true, '2026-08-21T18:00:51.186Z'),
  ('b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000003', 'Lighthouse Bedspace', 'Purok 5, Brgy. Potol, Dapitan City, Zamboanga del Norte', 'Dapitan City', 'Budget-friendly bedspace near the coast with a breezy common lounge. Great for students and young professionals on a tight budget.', '09181234502', 'lighthouse@demo.boardinghub.ph', array['Wi-Fi', 'Electric fan', 'Shared bathroom', 'Water included', 'Laundry area']::text[], 'Lights out in shared rooms by 11:00 PM.
Lockers provided — bring your own padlock.
No overnight visitors.', 'published', true, '2026-08-26T18:00:51.186Z'),
  ('b0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000003', 'Bayside Studio Suites', 'Brgy. Taguilon, Dapitan City, Zamboanga del Norte', 'Dapitan City', 'Private studio-type rooms with their own bathroom and kitchenette. A comfortable option for working students and professionals.', '09181234502', 'bayside@demo.boardinghub.ph', array['Wi-Fi', 'Air conditioning', 'Private bathroom', 'Kitchen access', 'Parking', 'CCTV', 'Curfew-free']::text[], 'Electricity is sub-metered and billed separately.
No loud music after 10:00 PM.
Two months advance, one month deposit.', 'published', true, '2026-08-31T18:00:51.186Z'),
  ('b0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000002', 'Greenleaf Ladies Dormitory', 'Purok 1, Brgy. Estaka, Dipolog City, Zamboanga del Norte', 'Dipolog City', 'A safe, female-only dormitory with 24/7 CCTV and a resident house mother. Clean shared rooms and a cozy study lounge.', '09171234501', 'greenleaf@demo.boardinghub.ph', array['Wi-Fi', 'Electric fan', 'Shared bathroom', 'Study area', 'CCTV', 'Water included', 'Electricity included']::text[], 'Female tenants only.
Curfew at 10:00 PM.
Male visitors allowed in the receiving area only.', 'published', true, '2026-09-05T18:00:51.186Z'),
  ('b0000000-0000-4000-8000-000000000006', 'a0000000-0000-4000-8000-000000000003', 'Dapitan Heritage Rooms', 'Brgy. Sta. Cruz, Dapitan City, Zamboanga del Norte', 'Dapitan City', 'Charming rooms in a renovated family home near the town plaza. Single and shared rooms with a homey atmosphere.', '09181234502', 'heritage@demo.boardinghub.ph', array['Wi-Fi', 'Electric fan', 'Shared bathroom', 'Kitchen access', 'Near school']::text[], 'Curfew at 10:30 PM.
Shared kitchen must be cleaned after use.
No smoking.', 'published', true, '2026-09-10T18:00:51.186Z')
on conflict (id) do nothing;
insert into public.property_images (id, property_id, url, sort_order) values
  ('c0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=70', 0),
  ('c0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', 'https://images.unsplash.com/photo-1505691938895-1758d7feb511?auto=format&fit=crop&w=1200&q=70', 1),
  ('c0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000001', 'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=1200&q=70', 2),
  ('c0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000002', 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=70', 0),
  ('c0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000002', 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=70', 1),
  ('c0000000-0000-4000-8000-000000000006', 'b0000000-0000-4000-8000-000000000002', 'https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=1200&q=70', 2),
  ('c0000000-0000-4000-8000-000000000007', 'b0000000-0000-4000-8000-000000000003', 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=1200&q=70', 0),
  ('c0000000-0000-4000-8000-000000000008', 'b0000000-0000-4000-8000-000000000003', 'https://images.unsplash.com/photo-1540518614846-7eded433c457?auto=format&fit=crop&w=1200&q=70', 1),
  ('c0000000-0000-4000-8000-000000000009', 'b0000000-0000-4000-8000-000000000003', 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=1200&q=70', 2),
  ('c0000000-0000-4000-8000-000000000010', 'b0000000-0000-4000-8000-000000000004', 'https://images.unsplash.com/photo-1554995207-c18c203602cb?auto=format&fit=crop&w=1200&q=70', 0),
  ('c0000000-0000-4000-8000-000000000011', 'b0000000-0000-4000-8000-000000000004', 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=70', 1),
  ('c0000000-0000-4000-8000-000000000012', 'b0000000-0000-4000-8000-000000000004', 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=1200&q=70', 2),
  ('c0000000-0000-4000-8000-000000000013', 'b0000000-0000-4000-8000-000000000005', 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1200&q=70', 0),
  ('c0000000-0000-4000-8000-000000000014', 'b0000000-0000-4000-8000-000000000005', 'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=1200&q=70', 1),
  ('c0000000-0000-4000-8000-000000000015', 'b0000000-0000-4000-8000-000000000005', 'https://images.unsplash.com/photo-1567767292278-a4f21aa2d36e?auto=format&fit=crop&w=1200&q=70', 2),
  ('c0000000-0000-4000-8000-000000000016', 'b0000000-0000-4000-8000-000000000006', 'https://images.unsplash.com/photo-1570129477492-45c003edd2be?auto=format&fit=crop&w=1200&q=70', 0),
  ('c0000000-0000-4000-8000-000000000017', 'b0000000-0000-4000-8000-000000000006', 'https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=1200&q=70', 1),
  ('c0000000-0000-4000-8000-000000000018', 'b0000000-0000-4000-8000-000000000006', 'https://images.unsplash.com/photo-1615874959474-d609969a20ed?auto=format&fit=crop&w=1200&q=70', 2)
on conflict (id) do nothing;
insert into public.rooms (id, property_id, room_number, room_type, monthly_rent, capacity, occupied, held, description) values
  ('d0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', '101', 'single', 3500, 1, 0, 0, 'Private single room with study desk and window.'),
  ('d0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', '102', 'shared', 2500, 2, 1, 0, 'Two-person room with individual cabinets.'),
  ('d0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000001', '103', 'bedspace', 1800, 4, 1, 0, 'Four-bed room with lockers.'),
  ('d0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000002', '201', 'single', 4500, 1, 0, 1, 'Air-conditioned single room.'),
  ('d0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000002', '202', 'shared', 3200, 2, 0, 0, 'Air-conditioned shared room for two.'),
  ('d0000000-0000-4000-8000-000000000006', 'b0000000-0000-4000-8000-000000000002', '203', 'studio', 6500, 2, 0, 0, 'Studio with private bathroom and kitchenette.'),
  ('d0000000-0000-4000-8000-000000000007', 'b0000000-0000-4000-8000-000000000003', 'A', 'bedspace', 1500, 6, 0, 0, 'Six-bed dorm with lockers and fans.'),
  ('d0000000-0000-4000-8000-000000000008', 'b0000000-0000-4000-8000-000000000003', 'B', 'bedspace', 1500, 6, 0, 0, 'Six-bed dorm near the lounge.'),
  ('d0000000-0000-4000-8000-000000000009', 'b0000000-0000-4000-8000-000000000004', 'S1', 'studio', 7000, 2, 0, 0, 'Studio with queen bed, kitchenette and private bath.'),
  ('d0000000-0000-4000-8000-000000000010', 'b0000000-0000-4000-8000-000000000004', 'S2', 'studio', 7500, 2, 0, 0, 'Corner studio with balcony.'),
  ('d0000000-0000-4000-8000-000000000011', 'b0000000-0000-4000-8000-000000000005', 'G1', 'shared', 2200, 3, 0, 0, 'Three-person room with bunk beds.'),
  ('d0000000-0000-4000-8000-000000000012', 'b0000000-0000-4000-8000-000000000005', 'G2', 'bedspace', 1700, 4, 0, 0, 'Four-bed room with study tables.'),
  ('d0000000-0000-4000-8000-000000000013', 'b0000000-0000-4000-8000-000000000006', 'H1', 'single', 3000, 1, 0, 0, 'Cozy single room facing the garden.'),
  ('d0000000-0000-4000-8000-000000000014', 'b0000000-0000-4000-8000-000000000006', 'H2', 'shared', 2300, 2, 0, 0, 'Shared room for two with built-in closet.')
on conflict (id) do nothing;
insert into public.reservations (id, tenant_id, room_id, property_id, move_in_date, contact_phone, message, status, landlord_remarks, created_at) values
  ('f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', '2026-09-01', '09191234503', 'Hello! I am a 2nd-year student nearby.', 'completed', null, '2026-09-10T18:00:51.305Z'),
  ('f0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000005', 'd0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000001', '2026-10-01', '09201234504', null, 'completed', null, '2026-10-10T18:00:51.305Z'),
  ('f0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000007', 'd0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000002', '2026-12-07', '09221234506', 'Can I move in next week?', 'approved', 'Approved. See you soon!', '2026-11-24T18:00:51.305Z'),
  ('f0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000006', 'd0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', '2026-12-14', '09211234505', 'Looking for a quiet room for this semester.', 'pending', null, '2026-11-28T18:00:51.306Z')
on conflict (id) do nothing;
insert into public.tenancies (id, tenant_id, room_id, property_id, reservation_id, monthly_rent, start_date, status, created_at) values
  ('e0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', 2500, '2026-09-01', 'active', '2026-09-20T18:00:51.305Z'),
  ('e0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000005', 'd0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000002', 1800, '2026-10-01', 'active', '2026-10-20T18:00:51.305Z')
on conflict (id) do nothing;
insert into public.rental_bills (id, tenancy_id, tenant_id, property_id, billing_month, amount, amount_paid, due_date, status, created_at) values
  ('90000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000001', '2026-09-01', 2500, 2500, '2026-09-05', 'paid', '2026-08-31T18:00:51.306Z'),
  ('90000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000001', '2026-10-01', 2500, 2500, '2026-10-05', 'paid', '2026-09-30T18:00:51.306Z'),
  ('90000000-0000-4000-8000-000000000003', 'e0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000001', '2026-11-01', 2500, 1000, '2026-11-05', 'partially_paid', '2026-10-30T18:00:51.306Z'),
  ('90000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000001', '2026-10-01', 1800, 1800, '2026-10-05', 'paid', '2026-09-30T18:00:51.307Z'),
  ('90000000-0000-4000-8000-000000000005', 'e0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000001', '2026-11-01', 1800, 0, '2026-11-05', 'unpaid', '2026-10-30T18:00:51.307Z')
on conflict (id) do nothing;
insert into public.payments (id, bill_id, tenant_id, property_id, amount, method, reference_no, status, verified_at, created_at) values
  ('80000000-0000-4000-8000-000000000001', '90000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000001', 2500, 'gcash', 'DEMO-GC-100231', 'verified', '2026-09-29T18:00:51.307Z', '2026-09-28T18:00:51.307Z'),
  ('80000000-0000-4000-8000-000000000002', '90000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000001', 2500, 'cash', null, 'verified', '2026-10-29T18:00:51.307Z', '2026-10-28T18:00:51.307Z'),
  ('80000000-0000-4000-8000-000000000003', '90000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000001', 1000, 'maya', 'DEMO-MY-552190', 'verified', '2026-11-24T18:00:51.307Z', '2026-11-23T18:00:51.307Z'),
  ('80000000-0000-4000-8000-000000000004', '90000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000001', 1500, 'gcash', 'DEMO-GC-118842', 'pending', null, '2026-11-28T18:00:51.307Z'),
  ('80000000-0000-4000-8000-000000000005', '90000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000001', 1800, 'bank_transfer', 'DEMO-BT-77310', 'verified', '2026-10-31T18:00:51.307Z', '2026-10-30T18:00:51.307Z')
on conflict (id) do nothing;
insert into public.maintenance_requests (id, tenancy_id, tenant_id, property_id, room_id, category, description, status, landlord_remarks, created_at) values
  ('70000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002', 'internet', 'Wi-Fi signal is very weak in Room 102 during the evening.', 'in_progress', 'Technician scheduled to install a repeater this week.', '2026-11-25T18:00:51.307Z'),
  ('70000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002', 'plumbing', 'Leaking faucet in the shared bathroom.', 'resolved', 'Faucet replaced.', '2026-11-04T18:00:51.307Z'),
  ('70000000-0000-4000-8000-000000000003', 'e0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000003', 'furniture', 'Upper bunk ladder is loose.', 'pending', null, '2026-11-28T18:00:51.307Z')
on conflict (id) do nothing;
insert into public.notifications (id, user_id, title, body, link, is_read, created_at) values
  ('60000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004', 'Payment verified', 'Your ₱1,000 Maya payment was verified.', '/tenant/payments', false, '2026-11-24T18:00:51.307Z'),
  ('60000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000004', 'Maintenance update', 'Your internet request is now In progress.', '/tenant/maintenance', false, '2026-11-27T18:00:51.307Z'),
  ('60000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000002', 'New reservation request', 'Miguel Reyes requested Room 101 at Casa Verde.', '/landlord/reservations', false, '2026-11-28T18:00:51.307Z'),
  ('60000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000002', 'Payment submitted', 'Andrea Santos submitted a ₱1,500 GCash payment.', '/landlord/payments', false, '2026-11-28T18:00:51.307Z'),
  ('60000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000007', 'Reservation approved', 'Your reservation for Room 201 at Sunrise was approved.', '/tenant/reservations', false, '2026-11-26T18:00:51.307Z')
on conflict (id) do nothing;
