-- =====================================================================
-- Boarding Hub 0002 — boarding house transfers, move-out requests, reservation
-- expiry, public landlord contact, room maintenance status, rent reminders.
-- Run AFTER 0001_boarding_hub.sql. Non-destructive and safe to re-run.
-- =====================================================================

-- ---------- landlord public contact (shown on listings; editable in Settings) ----------
alter table public.profiles add column if not exists public_phone text;
alter table public.profiles add column if not exists public_email text;
do $$ begin
  alter table public.profiles add constraint profiles_public_phone_check
    check (public_phone is null or public_phone ~ '^(09|\+639)\d{9}$');
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.profiles add constraint profiles_public_email_check
    check (public_email is null or (char_length(public_email) <= 254 and public_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'));
exception when duplicate_object then null; end $$;
grant update (full_name, phone, public_phone, public_email) on public.profiles to authenticated;

-- Backfill from contact details the landlord already published on their own listing.
update public.profiles p set
  public_phone = coalesce(p.public_phone, (select x.contact_phone from public.properties x
    where x.landlord_id = p.id and x.contact_phone ~ '^(09|\+639)\d{9}$' order by x.created_at limit 1)),
  public_email = coalesce(p.public_email, (select x.contact_email from public.properties x
    where x.landlord_id = p.id and x.contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' order by x.created_at limit 1))
where p.role = 'landlord' and (p.public_phone is null or p.public_email is null);

-- ---------- rooms: maintenance status ----------
alter table public.rooms add column if not exists under_maintenance boolean not null default false;
grant update (room_number, room_type, monthly_rent, capacity, description, under_maintenance) on public.rooms to authenticated;

-- ---------- reservations: expiry ----------
alter table public.reservations add column if not exists hold_until date;
alter table public.reservations drop constraint if exists reservations_status_check;
alter table public.reservations add constraint reservations_status_check
  check (status in ('pending','approved','rejected','cancelled','completed','expired'));
-- One open (pending/approved) reservation per tenant. Skipped with a notice if old data violates it.
do $$ begin
  if exists (select 1 from public.reservations where status in ('pending','approved') group by tenant_id having count(*) > 1) then
    raise notice 'reservations_one_open_per_tenant not created: some tenants have several open reservations. The rule is still enforced by create_reservation().';
  else
    create unique index if not exists reservations_one_open_per_tenant on public.reservations(tenant_id) where status in ('pending','approved');
  end if;
end $$;
create index if not exists reservations_open_idx on public.reservations(status, move_in_date) where status in ('pending','approved');

-- ---------- rent reminders ----------
alter table public.rental_bills add column if not exists reminder_sent_at timestamptz;
create index if not exists tenancies_tenant_idx on public.tenancies(tenant_id);

-- ---------- move-out requests ----------
create table if not exists public.move_out_requests (
  id uuid primary key default gen_random_uuid(),
  tenancy_id uuid not null references public.tenancies(id) on delete cascade,
  tenant_id uuid not null references public.profiles(id) on delete cascade,
  landlord_id uuid not null references public.profiles(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  requested_move_out_date date not null,
  actual_move_out_date date,
  reason text not null check (char_length(reason) between 3 and 500),
  remarks text check (char_length(remarks) <= 1000),
  landlord_remarks text check (char_length(landlord_remarks) <= 1000),
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled','completed')),
  reviewed_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists move_out_tenant_idx on public.move_out_requests(tenant_id);
create index if not exists move_out_property_idx on public.move_out_requests(property_id, status);
create unique index if not exists move_out_one_open_per_tenancy on public.move_out_requests(tenancy_id) where status in ('pending','approved');
drop trigger if exists move_out_requests_updated_at on public.move_out_requests;
create trigger move_out_requests_updated_at before update on public.move_out_requests for each row execute function public.set_updated_at();

-- read-only from the API; all writes go through the functions below
revoke all on public.move_out_requests from anon, authenticated;
grant select on public.move_out_requests to authenticated;
alter table public.move_out_requests enable row level security;
drop policy if exists move_out_requests_select on public.move_out_requests;
create policy move_out_requests_select on public.move_out_requests for select to authenticated
  using (tenant_id = auth.uid() or public.owns_property(property_id) or public.is_admin());

-- landlords may see profiles of current AND former tenants (reservations or tenancies on their properties)
create or replace function public.is_landlord_of_tenant(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from reservations r join properties p on p.id = r.property_id where r.tenant_id = tid and p.landlord_id = auth.uid())
      or exists (select 1 from tenancies t join properties p on p.id = t.property_id where t.tenant_id = tid and p.landlord_id = auth.uid()) $$;

-- ---------- public landlord contact for a property (owner looked up by landlord_id, never by city) ----------
create or replace function public.property_contact(p_property_id uuid)
returns table (landlord_id uuid, full_name text, phone text, email text)
language sql stable security definer set search_path = public as $$
  select pr.id, pr.full_name, pr.public_phone, pr.public_email
  from properties p join profiles pr on pr.id = p.landlord_id
  where p.id = p_property_id and pr.status = 'active'
    and (p.status = 'published' or p.landlord_id = auth.uid() or public.is_admin() or public.is_tenant_of_property(p.id)) $$;

-- =====================================================================
-- Housekeeping (lazy, no cron needed): expire stale reservations, send rent reminders.
-- Policy: an APPROVED reservation holds its space until move-in date + 7 days (hold_until).
--         A PENDING request expires once its move-in date passes without a decision.
-- =====================================================================
create or replace function public._housekeeping() returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select x.id, x.tenant_id, x.room_id, coalesce(x.hold_until, x.move_in_date + 7) as until, p.landlord_id, p.name as pname
           from reservations x join properties p on p.id = x.property_id
           where x.status = 'approved' and coalesce(x.hold_until, x.move_in_date + 7) < _today()
           for update of x skip locked loop
    update rooms set held = held - 1 where id = r.room_id and held > 0;
    update reservations set status = 'expired' where id = r.id;
    perform _notify(r.tenant_id, 'Reservation expired', 'Your approved reservation at ' || r.pname || ' expired because move-in was not confirmed by '
      || to_char(r.until, 'FMMon DD, YYYY') || '. Your current room, if any, is not affected.', '/tenant/reservations');
    perform _notify(r.landlord_id, 'Reservation expired', 'A held space at ' || r.pname || ' was released because move-in was not confirmed in time.', '/landlord/reservations');
  end loop;

  for r in select x.id, x.tenant_id, p.landlord_id, p.name as pname
           from reservations x join properties p on p.id = x.property_id
           where x.status = 'pending' and x.move_in_date < _today()
           for update of x skip locked loop
    update reservations set status = 'expired', landlord_remarks = coalesce(landlord_remarks, 'Expired: not reviewed before the requested move-in date.') where id = r.id;
    perform _notify(r.tenant_id, 'Reservation expired', 'Your request at ' || r.pname || ' expired because it was not reviewed before your move-in date.', '/tenant/reservations');
    perform _notify(r.landlord_id, 'Reservation expired', 'A pending request at ' || r.pname || ' expired without a decision.', '/landlord/reservations');
  end loop;

  for r in select b.id, b.tenant_id, b.billing_month, b.due_date, b.amount - b.amount_paid as bal
           from rental_bills b
           where b.status <> 'paid' and b.reminder_sent_at is null and b.due_date between _today() and _today() + 3
           for update of b skip locked loop
    update rental_bills set reminder_sent_at = now() where id = r.id;
    perform _notify(r.tenant_id, 'Rent due soon', 'Your ' || to_char(r.billing_month, 'FMMonth YYYY') || ' rent (balance ₱'
      || to_char(r.bal, 'FM999,999,990.00') || ') is due on ' || to_char(r.due_date, 'FMMon DD, YYYY') || '.', '/tenant/payments');
  end loop;
end $$;

create or replace function public.run_housekeeping() returns void
language sql security definer set search_path = public as $$ select public._housekeeping() $$;

-- Ends a tenancy (used by complete_move_out and end_tenancy). Keeps bills, payments and history.
create or replace function public._finish_tenancy(p_tenancy uuid, p_date date) returns void
language plpgsql security definer set search_path = public as $$
declare v_t tenancies; v_r record;
begin
  update tenancies set status = 'ended', end_date = p_date where id = p_tenancy and status = 'active' returning * into v_t;
  if not found then raise exception 'This tenancy has already ended.'; end if;
  update rooms set occupied = occupied - 1 where id = v_t.room_id and occupied > 0;
  -- an approved future reservation elsewhere can now be moved in: tell that landlord
  for v_r in select p.landlord_id, p.name, rm.room_number from reservations x
             join properties p on p.id = x.property_id join rooms rm on rm.id = x.room_id
             where x.tenant_id = v_t.tenant_id and x.status = 'approved' loop
    perform _notify(v_r.landlord_id, 'Tenant ready to move in', _name(v_t.tenant_id) || ' can now move in to Room ' || v_r.room_number
      || ' at ' || v_r.name || '. Confirm the move-in when they arrive.', '/landlord/reservations');
  end loop;
end $$;

-- =====================================================================
-- Reservations (redefined): tenants with an active room may reserve a FUTURE move-in.
-- =====================================================================
create or replace function public.create_reservation(p_room_id uuid, p_move_in date, p_phone text, p_message text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['tenant']); v_room rooms; v_prop properties; v_t tenancies; v_id uuid;
begin
  perform _housekeeping();
  perform 1 from profiles where id = v_uid for update;  -- serialise this tenant's requests
  select * into v_room from rooms where id = p_room_id for update;
  select * into v_prop from properties where id = v_room.property_id;
  if v_room.id is null or v_room.is_archived or v_prop.status <> 'published' then
    raise exception 'This room is not available for reservation.'; end if;
  if v_room.under_maintenance then raise exception 'This room is under maintenance and is not accepting reservations.'; end if;
  if p_move_in is null or p_move_in < _today() then raise exception 'Choose a move-in date from today onward.'; end if;
  if coalesce(p_phone, '') !~ '^(09|\+639)\d{9}$' then raise exception 'Enter a valid Philippine mobile number.'; end if;
  select * into v_t from tenancies where tenant_id = v_uid and status = 'active';
  if v_t.id is not null then
    if v_t.room_id = p_room_id then raise exception 'You already live in this room.'; end if;
    if p_move_in <= _today() then
      raise exception 'You still have an active room. Choose a future move-in date (after today) for your new room.'; end if;
  end if;
  if exists (select 1 from reservations where tenant_id = v_uid and status in ('pending','approved')) then
    raise exception 'You already have an open reservation. Cancel it or wait until it is completed before reserving another room.'; end if;
  if v_room.capacity - v_room.occupied - v_room.held < 1 then raise exception 'This room is fully booked.'; end if;
  insert into reservations (tenant_id, room_id, property_id, move_in_date, contact_phone, message)
  values (v_uid, p_room_id, v_prop.id, p_move_in, p_phone, nullif(trim(p_message), '')) returning id into v_id;
  perform _notify(v_prop.landlord_id, 'New reservation request',
    _name(v_uid) || ' requested Room ' || v_room.room_number || ' at ' || v_prop.name || ' for ' || to_char(p_move_in, 'FMMon DD, YYYY') || '.', '/landlord/reservations');
  return v_id;
end $$;

create or replace function public.cancel_reservation(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['tenant','landlord']); v_r reservations; v_prop properties;
begin
  perform _housekeeping();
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
declare v_uid uuid := _require_role(array['landlord']); v_r reservations; v_room rooms; v_until date;
begin
  perform _housekeeping();
  select * into v_r from reservations where id = p_id for update;
  if v_r.id is null or not owns_property(v_r.property_id) then raise exception 'Reservation not found.'; end if;
  if v_r.status <> 'pending' then raise exception 'Only pending reservations can be approved.'; end if;
  update rooms set held = held + 1 where id = v_r.room_id and not under_maintenance and not is_archived
    and capacity - occupied - held >= 1 returning * into v_room;
  if not found then raise exception 'No available space left in this room (or it is under maintenance).'; end if;
  v_until := greatest(v_r.move_in_date, _today()) + 7;
  update reservations set status = 'approved', hold_until = v_until, landlord_remarks = nullif(trim(p_remarks), '') where id = p_id;
  perform _notify(v_r.tenant_id, 'Reservation approved', 'Your reservation for Room ' || v_room.room_number || ' was approved. Your space is held until '
    || to_char(v_until, 'FMMon DD, YYYY') || '.', '/tenant/reservations');
end $$;

create or replace function public.reject_reservation(p_id uuid, p_remarks text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['landlord']); v_r reservations;
begin
  perform _housekeeping();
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
  perform _housekeeping();
  select * into v_r from reservations where id = p_id for update;
  if v_r.id is null or not owns_property(v_r.property_id) then raise exception 'Reservation not found.'; end if;
  if v_r.status = 'expired' then raise exception 'This reservation has expired and its space was released.'; end if;
  if v_r.status <> 'approved' then raise exception 'Only approved reservations can be moved in.'; end if;
  perform 1 from profiles where id = v_r.tenant_id for update;
  if exists (select 1 from tenancies where tenant_id = v_r.tenant_id and status = 'active') then
    raise exception 'This tenant still has an active tenancy. Their current landlord must complete the move-out first.'; end if;
  update rooms set held = held - 1, occupied = occupied + 1 where id = v_r.room_id and held >= 1 returning * into v_room;
  if not found then raise exception 'The reserved space is no longer held for this room.'; end if;
  insert into tenancies (tenant_id, room_id, property_id, reservation_id, monthly_rent, start_date)
  values (v_r.tenant_id, v_r.room_id, v_r.property_id, v_r.id, v_room.monthly_rent, greatest(v_r.move_in_date, _today())) returning id into v_t;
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
  perform _finish_tenancy(p_id, _today());
  update move_out_requests set status = 'completed', actual_move_out_date = _today(), completed_at = now()
    where tenancy_id = p_id and status in ('pending','approved');
  perform _notify(v_t.tenant_id, 'Tenancy ended', 'Your tenancy has been marked as ended by the landlord. Your rental history and any balance remain on record.', '/tenant/room');
end $$;

-- =====================================================================
-- Move-out requests
-- =====================================================================
create or replace function public.request_move_out(p_date date, p_reason text, p_remarks text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['tenant']); v_t tenancies; v_prop properties; v_room rooms; v_id uuid;
begin
  select * into v_t from tenancies where tenant_id = v_uid and status = 'active' for update;
  if v_t.id is null then raise exception 'You need an active room to request a move-out.'; end if;
  if p_date is null or p_date < _today() then raise exception 'Choose a move-out date from today onward.'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Tell your landlord the reason for moving out.'; end if;
  if exists (select 1 from move_out_requests where tenancy_id = v_t.id and status in ('pending','approved')) then
    raise exception 'You already have an open move-out request.'; end if;
  select * into v_prop from properties where id = v_t.property_id;
  select * into v_room from rooms where id = v_t.room_id;
  insert into move_out_requests (tenancy_id, tenant_id, landlord_id, property_id, room_id, requested_move_out_date, reason, remarks)
  values (v_t.id, v_uid, v_prop.landlord_id, v_t.property_id, v_t.room_id, p_date, left(trim(p_reason), 500), nullif(left(trim(coalesce(p_remarks, '')), 1000), ''))
  returning id into v_id;
  perform _notify(v_prop.landlord_id, 'New move-out request', _name(v_uid) || ' requested to move out of Room ' || v_room.room_number
    || ' at ' || v_prop.name || ' on ' || to_char(p_date, 'FMMon DD, YYYY') || '.', '/landlord/move-outs');
  return v_id;
end $$;

create or replace function public.cancel_move_out(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['tenant']); v_m move_out_requests;
begin
  select * into v_m from move_out_requests where id = p_id for update;
  if v_m.id is null or v_m.tenant_id <> v_uid then raise exception 'Move-out request not found.'; end if;
  if v_m.status not in ('pending','approved') then raise exception 'Only pending or approved move-out requests can be cancelled.'; end if;
  update move_out_requests set status = 'cancelled' where id = p_id;
  perform _notify(v_m.landlord_id, 'Move-out cancelled', _name(v_uid) || ' cancelled their move-out request.', '/landlord/move-outs');
end $$;

create or replace function public.review_move_out(p_id uuid, p_approve boolean, p_remarks text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['landlord']); v_m move_out_requests; v_s text;
begin
  select * into v_m from move_out_requests where id = p_id for update;
  if v_m.id is null or not owns_property(v_m.property_id) then raise exception 'Move-out request not found.'; end if;
  if v_m.status <> 'pending' then raise exception 'Only pending move-out requests can be reviewed.'; end if;
  v_s := case when p_approve then 'approved' else 'rejected' end;
  update move_out_requests set status = v_s, reviewed_at = now(), landlord_remarks = nullif(left(trim(coalesce(p_remarks, '')), 1000), '') where id = p_id;
  perform _notify(v_m.tenant_id, 'Move-out ' || v_s,
    case when p_approve then 'Your move-out on ' || to_char(v_m.requested_move_out_date, 'FMMon DD, YYYY') || ' was approved. Your room stays active until your landlord confirms the actual move-out.'
         else 'Your move-out request was not approved.' end || coalesce(' Remarks: ' || nullif(trim(p_remarks), ''), ''), '/tenant/room');
end $$;

create or replace function public.complete_move_out(p_id uuid, p_actual date, p_remarks text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := _require_role(array['landlord']); v_m move_out_requests; v_t tenancies; v_bal numeric; v_name text;
begin
  select * into v_m from move_out_requests where id = p_id for update;
  if v_m.id is null or not owns_property(v_m.property_id) then raise exception 'Move-out request not found.'; end if;
  if v_m.status <> 'approved' then raise exception 'Approve the move-out request before completing it.'; end if;
  select * into v_t from tenancies where id = v_m.tenancy_id for update;
  if p_actual is null or p_actual > _today() then raise exception 'The actual move-out date cannot be in the future.'; end if;
  if p_actual < v_t.start_date then raise exception 'The move-out date cannot be before the move-in date.'; end if;
  perform _finish_tenancy(v_t.id, p_actual);  -- bills, payments and balances are kept as-is
  update move_out_requests set status = 'completed', actual_move_out_date = p_actual, completed_at = now(),
    landlord_remarks = coalesce(nullif(left(trim(coalesce(p_remarks, '')), 1000), ''), landlord_remarks) where id = p_id;
  select coalesce(sum(amount - amount_paid), 0) into v_bal from rental_bills where tenancy_id = v_t.id;
  select name into v_name from properties where id = v_t.property_id;
  perform _notify(v_m.tenant_id, 'Move-out completed', 'Your move-out from ' || v_name || ' was recorded on ' || to_char(p_actual, 'FMMon DD, YYYY') || '.'
    || case when v_bal > 0 then ' An outstanding balance of ₱' || to_char(v_bal, 'FM999,999,990.00') || ' remains on record.' else '' end, '/tenant/room');
end $$;

-- ---------- function privileges ----------
revoke execute on function public._housekeeping() from public, anon, authenticated;
revoke execute on function public._finish_tenancy(uuid, date) from public, anon, authenticated;
grant execute on function public.property_contact(uuid), public.run_housekeeping(), public.is_landlord_of_tenant(uuid) to anon, authenticated;
do $$ declare f text; begin
  foreach f in array array[
    'create_reservation(uuid,date,text,text)', 'cancel_reservation(uuid)', 'approve_reservation(uuid,text)',
    'reject_reservation(uuid,text)', 'confirm_move_in(uuid)', 'end_tenancy(uuid)',
    'request_move_out(date,text,text)', 'cancel_move_out(uuid)', 'review_move_out(uuid,boolean,text)', 'complete_move_out(uuid,date,text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
