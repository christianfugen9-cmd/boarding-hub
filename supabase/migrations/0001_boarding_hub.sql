-- =====================================================================
-- Boarding Hub — schema, constraints, RLS, atomic business functions, storage
-- Run in Supabase Dashboard → SQL Editor (or `supabase db push`).
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------- utility ----------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

-- ---------- tables ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  email text not null,
  phone text check (phone is null or phone ~ '^(09|\+639)\d{9}$'),
  role text not null default 'tenant' check (role in ('tenant','landlord','admin')),
  status text not null default 'active' check (status in ('active','suspended')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  landlord_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  address text not null check (char_length(address) between 5 and 300),
  city text not null,
  description text check (char_length(description) <= 3000),
  contact_phone text,
  contact_email text,
  amenities text[] not null default '{}',
  house_rules text check (char_length(house_rules) <= 3000),
  status text not null default 'pending' check (status in ('pending','published','unpublished','rejected','archived')),
  admin_remarks text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists properties_landlord_idx on public.properties(landlord_id);
create index if not exists properties_status_idx on public.properties(status);
create index if not exists properties_city_idx on public.properties(city);

create table if not exists public.property_images (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  url text not null,
  storage_path text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists property_images_property_idx on public.property_images(property_id);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  room_number text not null check (char_length(room_number) between 1 and 20),
  room_type text not null check (room_type in ('single','shared','bedspace','studio')),
  monthly_rent numeric(10,2) not null check (monthly_rent > 0),
  capacity int not null check (capacity between 1 and 50),
  occupied int not null default 0 check (occupied >= 0),
  held int not null default 0 check (held >= 0),
  description text,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rooms_no_overbooking check (occupied + held <= capacity),
  constraint rooms_unique_number unique (property_id, room_number)
);
create index if not exists rooms_property_idx on public.rooms(property_id);

create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.profiles(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete restrict,
  property_id uuid not null references public.properties(id) on delete cascade,
  move_in_date date not null,
  contact_phone text not null,
  message text check (char_length(message) <= 1000),
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled','completed')),
  landlord_remarks text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists reservations_tenant_idx on public.reservations(tenant_id);
create index if not exists reservations_property_idx on public.reservations(property_id, status);
create unique index if not exists reservations_one_active_per_room
  on public.reservations(tenant_id, room_id) where status in ('pending','approved');

create table if not exists public.tenancies (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.profiles(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete restrict,
  property_id uuid not null references public.properties(id) on delete cascade,
  reservation_id uuid unique references public.reservations(id) on delete set null,
  monthly_rent numeric(10,2) not null check (monthly_rent > 0),
  start_date date not null,
  end_date date,
  status text not null default 'active' check (status in ('active','ended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tenancies_property_idx on public.tenancies(property_id, status);
create unique index if not exists tenancies_one_active_per_tenant on public.tenancies(tenant_id) where status = 'active';

create table if not exists public.rental_bills (
  id uuid primary key default gen_random_uuid(),
  tenancy_id uuid not null references public.tenancies(id) on delete cascade,
  tenant_id uuid not null references public.profiles(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  billing_month date not null check (extract(day from billing_month) = 1),
  amount numeric(10,2) not null check (amount > 0),
  amount_paid numeric(10,2) not null default 0 check (amount_paid >= 0 and amount_paid <= amount),
  due_date date not null,
  status text not null default 'unpaid' check (status in ('unpaid','partially_paid','paid')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rental_bills_one_per_month unique (tenancy_id, billing_month)
);
create index if not exists rental_bills_tenant_idx on public.rental_bills(tenant_id);
create index if not exists rental_bills_property_idx on public.rental_bills(property_id);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null references public.rental_bills(id) on delete cascade,
  tenant_id uuid not null references public.profiles(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  amount numeric(10,2) not null check (amount > 0),
  method text not null check (method in ('cash','gcash','maya','bank_transfer')),
  reference_no text check (char_length(reference_no) <= 60),
  proof_path text,
  status text not null default 'pending' check (status in ('pending','verified','rejected')),
  remarks text,
  recorded_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists payments_bill_idx on public.payments(bill_id);
create index if not exists payments_property_idx on public.payments(property_id, status);
create index if not exists payments_tenant_idx on public.payments(tenant_id);

create table if not exists public.maintenance_requests (
  id uuid primary key default gen_random_uuid(),
  tenancy_id uuid not null references public.tenancies(id) on delete cascade,
  tenant_id uuid not null references public.profiles(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete restrict,
  category text not null check (category in ('water','electricity','internet','furniture','plumbing','other')),
  description text not null check (char_length(description) between 10 and 2000),
  photo_path text,
  status text not null default 'pending' check (status in ('pending','in_progress','resolved')),
  landlord_remarks text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists maintenance_property_idx on public.maintenance_requests(property_id, status);
create index if not exists maintenance_tenant_idx on public.maintenance_requests(tenant_id);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text,
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);

-- updated_at triggers
do $$ declare t text; begin
  foreach t in array array['profiles','properties','rooms','reservations','tenancies','rental_bills','payments','maintenance_requests'] loop
    execute format('drop trigger if exists %I_updated_at on public.%I', t, t);
    execute format('create trigger %I_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- ---------- auth → profile (role can only be tenant or landlord at signup) ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare r text := coalesce(new.raw_user_meta_data->>'role', 'tenant');
begin
  if r not in ('tenant','landlord') then r := 'tenant'; end if;  -- never 'admin'
  insert into public.profiles (id, full_name, email, phone, role)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'full_name', ''), 120), new.email,
          nullif(new.raw_user_meta_data->>'phone', ''), r);
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- authorization helpers ----------
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid() and status = 'active' $$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() = 'admin', false) $$;

create or replace function public.owns_property(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from properties where id = pid and landlord_id = auth.uid()) $$;

create or replace function public.is_tenant_of_property(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from reservations where property_id = pid and tenant_id = auth.uid())
      or exists (select 1 from tenancies where property_id = pid and tenant_id = auth.uid()) $$;

create or replace function public.is_landlord_of_tenant(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from reservations r join properties p on p.id = r.property_id
                 where r.tenant_id = tid and p.landlord_id = auth.uid()) $$;

create or replace function public._require_role(p_roles text[]) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare v uuid := auth.uid(); r text;
begin
  if v is null then raise exception 'Please log in to continue.' using errcode = '28000'; end if;
  select role into r from profiles where id = v and status = 'active';
  if r is null or not (r = any (p_roles)) then
    raise exception 'You are not allowed to perform this action.' using errcode = '42501';
  end if;
  return v;
end $$;

create or replace function public._notify(p_user uuid, p_title text, p_body text, p_link text) returns void
language sql security definer set search_path = public as $$
  insert into notifications (user_id, title, body, link) values (p_user, p_title, p_body, p_link) $$;

create or replace function public._name(p_user uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(full_name, ''), 'A tenant') from profiles where id = p_user $$;

create or replace function public._today() returns date
language sql stable as $$ select (now() at time zone 'Asia/Manila')::date $$;

create or replace function public._recompute_bill(p_bill uuid) returns void
language sql security definer set search_path = public as $$
  with s as (select coalesce(sum(amount), 0) as paid from payments where bill_id = p_bill and status = 'verified')
  update rental_bills b set amount_paid = s.paid,
    status = case when s.paid >= b.amount then 'paid' when s.paid > 0 then 'partially_paid' else 'unpaid' end
  from s where b.id = p_bill $$;

-- ---------- privileges: writes only through allowed columns or RPCs ----------
revoke insert, update, delete on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
grant insert (landlord_id, name, address, city, description, contact_phone, contact_email, amenities, house_rules) on public.properties to authenticated;
grant update (name, address, city, description, contact_phone, contact_email, amenities, house_rules) on public.properties to authenticated;
grant insert (property_id, url, storage_path, sort_order) on public.property_images to authenticated;
grant delete on public.property_images to authenticated;
grant insert (property_id, room_number, room_type, monthly_rent, capacity, description) on public.rooms to authenticated;
grant update (room_number, room_type, monthly_rent, capacity, description) on public.rooms to authenticated;
grant update (is_read) on public.notifications to authenticated;

-- ---------- row level security ----------
alter table public.profiles enable row level security;
alter table public.properties enable row level security;
alter table public.property_images enable row level security;
alter table public.rooms enable row level security;
alter table public.reservations enable row level security;
alter table public.tenancies enable row level security;
alter table public.rental_bills enable row level security;
alter table public.payments enable row level security;
alter table public.maintenance_requests enable row level security;
alter table public.notifications enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin() or public.is_landlord_of_tenant(id));
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists properties_select on public.properties;
create policy properties_select on public.properties for select to anon, authenticated
  using (status = 'published' or landlord_id = auth.uid() or public.is_admin() or public.is_tenant_of_property(id));
drop policy if exists properties_insert on public.properties;
create policy properties_insert on public.properties for insert to authenticated
  with check (landlord_id = auth.uid() and public.my_role() = 'landlord');
drop policy if exists properties_update on public.properties;
create policy properties_update on public.properties for update to authenticated
  using (landlord_id = auth.uid()) with check (landlord_id = auth.uid());

drop policy if exists images_select on public.property_images;
create policy images_select on public.property_images for select to anon, authenticated
  using (exists (select 1 from public.properties p where p.id = property_id));
drop policy if exists images_insert on public.property_images;
create policy images_insert on public.property_images for insert to authenticated
  with check (public.owns_property(property_id));
drop policy if exists images_delete on public.property_images;
create policy images_delete on public.property_images for delete to authenticated
  using (public.owns_property(property_id));

drop policy if exists rooms_select on public.rooms;
create policy rooms_select on public.rooms for select to anon, authenticated
  using (exists (select 1 from public.properties p where p.id = property_id));
drop policy if exists rooms_insert on public.rooms;
create policy rooms_insert on public.rooms for insert to authenticated
  with check (public.owns_property(property_id));
drop policy if exists rooms_update on public.rooms;
create policy rooms_update on public.rooms for update to authenticated
  using (public.owns_property(property_id)) with check (public.owns_property(property_id));

do $$ declare t text; begin
  foreach t in array array['reservations','tenancies','rental_bills','payments','maintenance_requests'] loop
    execute format('drop policy if exists %I_select on public.%I', t, t);
    execute format('create policy %I_select on public.%I for select to authenticated using (tenant_id = auth.uid() or public.owns_property(property_id) or public.is_admin())', t, t);
  end loop;
end $$;

drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists notifications_update on public.notifications;
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- =====================================================================
-- Atomic business functions (row locks + conditional updates prevent overbooking
-- and duplicate verification). All run as SECURITY DEFINER with explicit checks.
-- =====================================================================
create or replace function public.create_reservation(p_room_id uuid, p_move_in date, p_phone text, p_message text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['tenant']); v_room rooms; v_prop properties; v_id uuid;
begin
  select * into v_room from rooms where id = p_room_id for update;
  select * into v_prop from properties where id = v_room.property_id;
  if v_room.id is null or v_room.is_archived or v_prop.status <> 'published' then
    raise exception 'This room is not available for reservation.'; end if;
  if p_move_in is null or p_move_in < _today() then raise exception 'Choose a move-in date from today onward.'; end if;
  if coalesce(p_phone, '') !~ '^(09|\+639)\d{9}$' then raise exception 'Enter a valid Philippine mobile number.'; end if;
  if exists (select 1 from tenancies where tenant_id = v_uid and status = 'active') then
    raise exception 'You already have an active room. Your current tenancy must end first.'; end if;
  if exists (select 1 from reservations where tenant_id = v_uid and room_id = p_room_id and status in ('pending','approved')) then
    raise exception 'You already have an active request for this room.'; end if;
  if v_room.capacity - v_room.occupied - v_room.held < 1 then raise exception 'This room is fully booked.'; end if;
  insert into reservations (tenant_id, room_id, property_id, move_in_date, contact_phone, message)
  values (v_uid, p_room_id, v_prop.id, p_move_in, p_phone, nullif(trim(p_message), '')) returning id into v_id;
  perform _notify(v_prop.landlord_id, 'New reservation request',
    _name(v_uid) || ' requested Room ' || v_room.room_number || ' at ' || v_prop.name || '.', '/landlord/reservations');
  return v_id;
end $$;

create or replace function public.cancel_reservation(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['tenant','landlord']); v_r reservations; v_prop properties;
begin
  select * into v_r from reservations where id = p_id for update;
  select * into v_prop from properties where id = v_r.property_id;
  if v_r.id is null or not (v_r.tenant_id = v_uid or v_prop.landlord_id = v_uid) then raise exception 'Reservation not found.'; end if;
  if v_r.status not in ('pending','approved') then raise exception 'Only pending or approved reservations can be cancelled.'; end if;
  if v_r.status = 'approved' then update rooms set held = held - 1 where id = v_r.room_id and held > 0; end if;
  update reservations set status = 'cancelled' where id = p_id;
  if v_uid = v_r.tenant_id then
    perform _notify(v_prop.landlord_id, 'Reservation cancelled', _name(v_uid) || ' cancelled a reservation at ' || v_prop.name || '.', '/landlord/reservations');
  else
    perform _notify(v_r.tenant_id, 'Reservation cancelled', 'Your reservation at ' || v_prop.name || ' was cancelled by the landlord.', '/tenant/reservations');
  end if;
end $$;

create or replace function public.approve_reservation(p_id uuid, p_remarks text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['landlord']); v_r reservations; v_room rooms;
begin
  select * into v_r from reservations where id = p_id for update;
  if v_r.id is null or not owns_property(v_r.property_id) then raise exception 'Reservation not found.'; end if;
  if v_r.status <> 'pending' then raise exception 'Only pending reservations can be approved.'; end if;
  update rooms set held = held + 1 where id = v_r.room_id and capacity - occupied - held >= 1 returning * into v_room;
  if not found then raise exception 'No available space left in this room.'; end if;
  update reservations set status = 'approved', landlord_remarks = nullif(trim(p_remarks), '') where id = p_id;
  perform _notify(v_r.tenant_id, 'Reservation approved', 'Your reservation for Room ' || v_room.room_number || ' was approved.', '/tenant/reservations');
end $$;

create or replace function public.reject_reservation(p_id uuid, p_remarks text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['landlord']); v_r reservations;
begin
  select * into v_r from reservations where id = p_id for update;
  if v_r.id is null or not owns_property(v_r.property_id) then raise exception 'Reservation not found.'; end if;
  if v_r.status <> 'pending' then raise exception 'Only pending reservations can be rejected.'; end if;
  update reservations set status = 'rejected', landlord_remarks = nullif(trim(p_remarks), '') where id = p_id;
  perform _notify(v_r.tenant_id, 'Reservation rejected', 'Your reservation request was not approved.' ||
    coalesce(' Remarks: ' || nullif(trim(p_remarks), ''), ''), '/tenant/reservations');
end $$;

create or replace function public.confirm_move_in(p_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['landlord']); v_r reservations; v_room rooms; v_t uuid;
begin
  select * into v_r from reservations where id = p_id for update;
  if v_r.id is null or not owns_property(v_r.property_id) then raise exception 'Reservation not found.'; end if;
  if v_r.status <> 'approved' then raise exception 'Only approved reservations can be moved in.'; end if;
  if exists (select 1 from tenancies where tenant_id = v_r.tenant_id and status = 'active') then
    raise exception 'This tenant already has an active tenancy.'; end if;
  -- convert the existing hold into occupancy (no double counting)
  update rooms set held = held - 1, occupied = occupied + 1 where id = v_r.room_id and held >= 1 returning * into v_room;
  if not found then raise exception 'The reserved space is no longer held for this room.'; end if;
  insert into tenancies (tenant_id, room_id, property_id, reservation_id, monthly_rent, start_date)
  values (v_r.tenant_id, v_r.room_id, v_r.property_id, v_r.id, v_room.monthly_rent, v_r.move_in_date) returning id into v_t;
  update reservations set status = 'completed' where id = p_id;
  perform _notify(v_r.tenant_id, 'Welcome to your new room!', 'Your move-in to Room ' || v_room.room_number || ' is confirmed.', '/tenant/room');
  return v_t;
end $$;

create or replace function public.end_tenancy(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['landlord']); v_t tenancies;
begin
  select * into v_t from tenancies where id = p_id for update;
  if v_t.id is null or not owns_property(v_t.property_id) then raise exception 'Tenancy not found.'; end if;
  if v_t.status <> 'active' then raise exception 'This tenancy has already ended.'; end if;
  update rooms set occupied = occupied - 1 where id = v_t.room_id and occupied > 0;
  update tenancies set status = 'ended', end_date = _today() where id = p_id;
  perform _notify(v_t.tenant_id, 'Tenancy ended', 'Your tenancy has been marked as ended by the landlord.', '/tenant/room');
end $$;

create or replace function public.create_bill(p_tenancy_id uuid, p_month date, p_amount numeric, p_due date, p_notes text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['landlord']); v_t tenancies; v_id uuid; v_month date := date_trunc('month', p_month)::date;
begin
  select * into v_t from tenancies where id = p_tenancy_id for update;
  if v_t.id is null or not owns_property(v_t.property_id) then raise exception 'Tenancy not found.'; end if;
  if v_t.status <> 'active' then raise exception 'Bills can only be created for active tenancies.'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Amount must be greater than zero.'; end if;
  if p_due is null then raise exception 'Choose a due date.'; end if;
  if exists (select 1 from rental_bills where tenancy_id = p_tenancy_id and billing_month = v_month) then
    raise exception 'A bill for this month already exists for this tenant.'; end if;
  insert into rental_bills (tenancy_id, tenant_id, property_id, billing_month, amount, due_date, notes)
  values (v_t.id, v_t.tenant_id, v_t.property_id, v_month, p_amount, p_due, nullif(trim(p_notes), '')) returning id into v_id;
  perform _notify(v_t.tenant_id, 'New rent bill', 'A ₱' || to_char(p_amount, 'FM999,999,990.00') || ' bill is due on ' || p_due || '.', '/tenant/payments');
  return v_id;
end $$;

create or replace function public.submit_payment(p_bill_id uuid, p_amount numeric, p_method text, p_reference text default null, p_proof_path text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['tenant']); v_b rental_bills; v_pending numeric; v_id uuid;
begin
  select * into v_b from rental_bills where id = p_bill_id for update;
  if v_b.id is null or v_b.tenant_id <> v_uid then raise exception 'Bill not found.'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter an amount greater than zero.'; end if;
  if p_method not in ('cash','gcash','maya','bank_transfer') then raise exception 'Choose a valid payment method.'; end if;
  if p_method <> 'cash' and coalesce(trim(p_reference), '') = '' then raise exception 'Enter the reference number from your receipt.'; end if;
  if p_proof_path is not null and split_part(p_proof_path, '/', 1) <> v_uid::text then raise exception 'Invalid proof file.'; end if;
  select coalesce(sum(amount), 0) into v_pending from payments where bill_id = p_bill_id and status = 'pending';
  if p_amount > v_b.amount - v_b.amount_paid - v_pending then
    raise exception 'Amount exceeds the remaining balance (including payments awaiting verification).'; end if;
  insert into payments (bill_id, tenant_id, property_id, amount, method, reference_no, proof_path)
  values (v_b.id, v_uid, v_b.property_id, p_amount, p_method, nullif(trim(p_reference), ''), p_proof_path) returning id into v_id;
  perform _notify((select landlord_id from properties where id = v_b.property_id), 'Payment submitted',
    _name(v_uid) || ' submitted a ₱' || to_char(p_amount, 'FM999,999,990.00') || ' payment for verification.', '/landlord/payments');
  return v_id;
end $$;

create or replace function public.verify_payment(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['landlord']); v_p payments; v_b rental_bills;
begin
  select * into v_p from payments where id = p_id for update;  -- serialises concurrent verifications
  if v_p.id is null or not owns_property(v_p.property_id) then raise exception 'Payment not found.'; end if;
  if v_p.status <> 'pending' then raise exception 'This payment has already been processed.'; end if;
  select * into v_b from rental_bills where id = v_p.bill_id for update;
  if v_p.amount > v_b.amount - v_b.amount_paid then raise exception 'Payment exceeds the remaining balance of this bill.'; end if;
  update payments set status = 'verified', verified_at = now(), recorded_by = v_uid where id = p_id;
  perform _recompute_bill(v_b.id);
  perform _notify(v_p.tenant_id, 'Payment verified', 'Your ₱' || to_char(v_p.amount, 'FM999,999,990.00') || ' payment was verified.', '/tenant/payments');
end $$;

create or replace function public.reject_payment(p_id uuid, p_remarks text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['landlord']); v_p payments;
begin
  select * into v_p from payments where id = p_id for update;
  if v_p.id is null or not owns_property(v_p.property_id) then raise exception 'Payment not found.'; end if;
  if v_p.status <> 'pending' then raise exception 'This payment has already been processed.'; end if;
  update payments set status = 'rejected', remarks = nullif(trim(p_remarks), ''), recorded_by = v_uid where id = p_id;
  perform _notify(v_p.tenant_id, 'Payment rejected', 'Your ₱' || to_char(v_p.amount, 'FM999,999,990.00') || ' payment was rejected.' ||
    coalesce(' Remarks: ' || nullif(trim(p_remarks), ''), ''), '/tenant/payments');
end $$;

create or replace function public.record_payment(p_bill_id uuid, p_amount numeric, p_method text, p_reference text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['landlord']); v_b rental_bills; v_id uuid;
begin
  select * into v_b from rental_bills where id = p_bill_id for update;
  if v_b.id is null or not owns_property(v_b.property_id) then raise exception 'Bill not found.'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter an amount greater than zero.'; end if;
  if p_method not in ('cash','gcash','maya','bank_transfer') then raise exception 'Choose a valid payment method.'; end if;
  if p_amount > v_b.amount - v_b.amount_paid then raise exception 'Amount exceeds the remaining balance of this bill.'; end if;
  insert into payments (bill_id, tenant_id, property_id, amount, method, reference_no, status, remarks, recorded_by, verified_at)
  values (v_b.id, v_b.tenant_id, v_b.property_id, p_amount, p_method, nullif(trim(p_reference), ''), 'verified', 'Recorded by landlord', v_uid, now())
  returning id into v_id;
  perform _recompute_bill(v_b.id);
  perform _notify(v_b.tenant_id, 'Payment recorded', 'Your landlord recorded a ₱' || to_char(p_amount, 'FM999,999,990.00') || ' payment.', '/tenant/payments');
  return v_id;
end $$;

create or replace function public.create_maintenance(p_category text, p_description text, p_photo_path text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['tenant']); v_t tenancies; v_id uuid;
begin
  select * into v_t from tenancies where tenant_id = v_uid and status = 'active';
  if v_t.id is null then raise exception 'Only tenants with an active room can submit maintenance requests.'; end if;
  if p_photo_path is not null and split_part(p_photo_path, '/', 1) <> v_uid::text then raise exception 'Invalid photo file.'; end if;
  if char_length(trim(coalesce(p_description, ''))) < 10 then raise exception 'Describe the concern in at least 10 characters.'; end if;
  insert into maintenance_requests (tenancy_id, tenant_id, property_id, room_id, category, description, photo_path)
  values (v_t.id, v_uid, v_t.property_id, v_t.room_id, p_category, trim(p_description), p_photo_path) returning id into v_id;
  perform _notify((select landlord_id from properties where id = v_t.property_id), 'New maintenance request',
    _name(v_uid) || ' reported a ' || p_category || ' concern.', '/landlord/maintenance');
  return v_id;
end $$;

create or replace function public.update_maintenance(p_id uuid, p_status text, p_remarks text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['landlord']); v_m maintenance_requests;
begin
  select * into v_m from maintenance_requests where id = p_id for update;
  if v_m.id is null or not owns_property(v_m.property_id) then raise exception 'Request not found.'; end if;
  if p_status not in ('pending','in_progress','resolved') then raise exception 'Invalid status.'; end if;
  update maintenance_requests set status = p_status, landlord_remarks = coalesce(nullif(trim(p_remarks), ''), landlord_remarks) where id = p_id;
  perform _notify(v_m.tenant_id, 'Maintenance update', 'Your ' || v_m.category || ' request is now ' || replace(p_status, '_', ' ') || '.', '/tenant/maintenance');
end $$;

create or replace function public.set_property_status(p_id uuid, p_status text, p_remarks text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['landlord','admin']); v_p properties; v_admin boolean := is_admin();
begin
  select * into v_p from properties where id = p_id for update;
  if v_p.id is null or (not v_admin and v_p.landlord_id <> v_uid) then raise exception 'Property not found.'; end if;
  if not v_admin then
    if p_status = 'archived' then
      if exists (select 1 from tenancies where property_id = p_id and status = 'active') then
        raise exception 'End all active tenancies before archiving this property.'; end if;
    elsif p_status = 'pending' then
      if v_p.status not in ('unpublished','rejected','archived') then raise exception 'This listing cannot be resubmitted right now.'; end if;
    else raise exception 'Only administrators can publish or unpublish listings.';
    end if;
    update properties set status = p_status where id = p_id;
  else
    if p_status not in ('published','unpublished','rejected','pending') then raise exception 'Invalid status.'; end if;
    update properties set status = p_status, admin_remarks = nullif(trim(p_remarks), '') where id = p_id;
    perform _notify(v_p.landlord_id, 'Listing ' || p_status, v_p.name || ' is now ' || p_status || '.' ||
      coalesce(' Remarks: ' || nullif(trim(p_remarks), ''), ''), '/landlord/properties');
  end if;
end $$;

create or replace function public.set_room_archived(p_id uuid, p_archived boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['landlord']); v_r rooms;
begin
  select * into v_r from rooms where id = p_id for update;
  if v_r.id is null or not owns_property(v_r.property_id) then raise exception 'Room not found.'; end if;
  if p_archived and v_r.occupied + v_r.held > 0 then raise exception 'This room has occupied or held spaces and cannot be archived.'; end if;
  update rooms set is_archived = p_archived where id = p_id;
end $$;

create or replace function public.admin_update_user(p_id uuid, p_role text default null, p_status text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['admin']);
begin
  if p_id = v_uid then raise exception 'You cannot change your own account here.'; end if;
  if p_role is not null and p_role not in ('tenant','landlord','admin') then raise exception 'Invalid role.'; end if;
  if p_status is not null and p_status not in ('active','suspended') then raise exception 'Invalid status.'; end if;
  update profiles set role = coalesce(p_role, role), status = coalesce(p_status, status) where id = p_id;
  if not found then raise exception 'User not found.'; end if;
end $$;

create or replace function public.admin_stats()
returns json language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['admin']);
begin
  return json_build_object(
    'tenants', (select count(*) from profiles where role = 'tenant'),
    'landlords', (select count(*) from profiles where role = 'landlord'),
    'properties', (select count(*) from properties),
    'published', (select count(*) from properties where status = 'published'),
    'pending', (select count(*) from properties where status = 'pending'),
    'rooms', (select count(*) from rooms where not is_archived),
    'reservations', (select count(*) from reservations),
    'activeTenancies', (select count(*) from tenancies where status = 'active'));
end $$;

-- RLS helper functions must be executable by API roles (explicit, in case the project
-- was created without automatic API grants)
grant usage on schema public to anon, authenticated;
grant execute on function public.my_role(), public.is_admin(), public.owns_property(uuid),
  public.is_tenant_of_property(uuid), public.is_landlord_of_tenant(uuid), public._today() to anon, authenticated;

-- internal helpers are not callable from the API
revoke execute on function public._notify(uuid, text, text, text) from public, anon, authenticated;
revoke execute on function public._recompute_bill(uuid) from public, anon, authenticated;
revoke execute on function public._name(uuid) from public, anon, authenticated;
revoke execute on function public._require_role(text[]) from public, anon, authenticated;
-- business RPCs require a signed-in user
do $$ declare f text; begin
  foreach f in array array[
    'create_reservation(uuid,date,text,text)', 'cancel_reservation(uuid)', 'approve_reservation(uuid,text)',
    'reject_reservation(uuid,text)', 'confirm_move_in(uuid)', 'end_tenancy(uuid)', 'create_bill(uuid,date,numeric,date,text)',
    'submit_payment(uuid,numeric,text,text,text)', 'verify_payment(uuid)', 'reject_payment(uuid,text)',
    'record_payment(uuid,numeric,text,text)', 'create_maintenance(text,text,text)', 'update_maintenance(uuid,text,text)',
    'set_property_status(uuid,text,text)', 'set_room_archived(uuid,boolean)', 'admin_update_user(uuid,text,text)', 'admin_stats()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- =====================================================================
-- Storage buckets & policies
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('property-images', 'property-images', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('payment-proofs', 'payment-proofs', false, 5242880, array['image/jpeg','image/png','image/webp']),
  ('maintenance-photos', 'maintenance-photos', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "bh property images upload" on storage.objects;
create policy "bh property images upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'property-images' and (storage.foldername(name))[1] = auth.uid()::text and public.my_role() = 'landlord');
drop policy if exists "bh property images delete" on storage.objects;
create policy "bh property images delete" on storage.objects for delete to authenticated
  using (bucket_id = 'property-images' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "bh payment proofs upload" on storage.objects;
create policy "bh payment proofs upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = auth.uid()::text and public.my_role() = 'tenant');
drop policy if exists "bh payment proofs read" on storage.objects;
create policy "bh payment proofs read" on storage.objects for select to authenticated
  using (bucket_id = 'payment-proofs' and (
    (storage.foldername(name))[1] = auth.uid()::text or public.is_admin()
    or exists (select 1 from public.payments p where p.proof_path = objects.name and public.owns_property(p.property_id))));

drop policy if exists "bh maintenance photos upload" on storage.objects;
create policy "bh maintenance photos upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'maintenance-photos' and (storage.foldername(name))[1] = auth.uid()::text and public.my_role() = 'tenant');
drop policy if exists "bh maintenance photos read" on storage.objects;
create policy "bh maintenance photos read" on storage.objects for select to authenticated
  using (bucket_id = 'maintenance-photos' and (
    (storage.foldername(name))[1] = auth.uid()::text or public.is_admin()
    or exists (select 1 from public.maintenance_requests m where m.photo_path = objects.name and public.owns_property(m.property_id))));
