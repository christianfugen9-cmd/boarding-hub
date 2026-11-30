// FICTIONAL demonstration data — all people, properties, phone numbers, payments and figures are made up.
// Used by local demo mode and by scripts/generate-seed.mjs to produce supabase/seed.sql.
// Images: Unsplash photos (free to use under the Unsplash License).

// IDs use n >= 101 so they never collide with the old (pre-0002) demo records.
const uid = (group, n) => `${group}0000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const img = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=70`

const pad = (n) => String(n).padStart(2, '0')
const manilaToday = () => {
  const s = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
  const [y, m, d] = s.split('-').map(Number)
  return { y, m, d }
}
/** First day of month offset from current Manila month, YYYY-MM-DD */
const monthStart = (offset) => {
  const { y, m } = manilaToday()
  const dt = new Date(Date.UTC(y, m - 1 + offset, 1))
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-01`
}
const dayOf = (monthIso, day) => monthIso.slice(0, 8) + pad(day)
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString()

export const DEMO_PASSWORD = 'Demo1234!'
export const HOLD_DAYS = 7 // approved reservations hold a space until move-in date + 7 days

/** Old demo accounts removed in 0002 (kept here only so scripts/tests can verify the cleanup). */
export const OLD_DEMO_EMAILS = ['landlord@demo.boardinghub.ph', 'landlord2@demo.boardinghub.ph', 'tenant@demo.boardinghub.ph', 'tenant2@demo.boardinghub.ph', 'tenant3@demo.boardinghub.ph', 'tenant4@demo.boardinghub.ph']

export const DEMO_ACCOUNTS = {
  tenant1: 'tenant1@demo.com',
  tenant2: 'tenant2@demo.com',
  dapitanLandlord: 'dapitanlandlord@demo.com',
  dipologLandlord: 'dipologlandlord@demo.com',
  admin: 'admin@demo.boardinghub.ph',
}

export function buildDemoData() {
  const U = { admin: uid('a', 1), dapitanLL: uid('a', 101), dipologLL: uid('a', 102), tenant1: uid('a', 103), tenant2: uid('a', 104) }
  const users = [
    { id: U.admin, email: DEMO_ACCOUNTS.admin, full_name: 'Platform Admin (Demo)', phone: '09170000001', role: 'admin' },
    { id: U.dapitanLL, email: DEMO_ACCOUNTS.dapitanLandlord, full_name: 'Dapitan Landlord', phone: '09170001001', role: 'landlord', public_phone: '09170001001', public_email: DEMO_ACCOUNTS.dapitanLandlord },
    { id: U.dipologLL, email: DEMO_ACCOUNTS.dipologLandlord, full_name: 'Dipolog Landlord', phone: '09170002002', role: 'landlord', public_phone: '09170002002', public_email: DEMO_ACCOUNTS.dipologLandlord },
    { id: U.tenant1, email: DEMO_ACCOUNTS.tenant1, full_name: 'Tenant 1', phone: '09170003003', role: 'tenant' },
    { id: U.tenant2, email: DEMO_ACCOUNTS.tenant2, full_name: 'Tenant 2', phone: '09170004004', role: 'tenant' },
  ].map((u, i) => ({ public_phone: null, public_email: null, ...u, status: 'active', is_demo: true, created_at: daysAgo(120 - i) }))

  const P = { dapitan: uid('b', 101), dipolog: uid('b', 102) }
  const base = { status: 'published', is_demo: true, admin_remarks: null, contact_phone: null, contact_email: null }
  const properties = [
    {
      id: P.dapitan, landlord_id: U.dapitanLL, name: 'Dapitan City Boarding House', city: 'Dapitan City',
      address: 'Purok 2, Brgy. Potol, Dapitan City, Zamboanga del Norte 7101',
      description: 'A clean, quiet boarding house near the Dapitan coastline and a short ride from the city plaza and schools. Bright rooms, a breezy common lounge, and a caretaker on site.',
      amenities: ['Wi-Fi', 'Electric fan', 'Shared bathroom', 'Kitchen access', 'Laundry area', 'CCTV', 'Water included'],
      house_rules: 'Quiet hours from 10:00 PM to 6:00 AM.\nNo smoking inside the building.\nVisitors allowed in the lounge until 8:00 PM.\nShared kitchen must be cleaned after use.',
      created_at: daysAgo(110),
    },
    {
      id: P.dipolog, landlord_id: U.dipologLL, name: 'Dipolog City Boarding House', city: 'Dipolog City',
      address: 'Purok 3, Brgy. Miputak, Dipolog City, Zamboanga del Norte 7100',
      description: 'A modern boarding house a short walk from schools and the Dipolog city proper. Air-conditioned options, fast Wi-Fi, and a shared study area for students and young professionals.',
      amenities: ['Wi-Fi', 'Air conditioning', 'Shared bathroom', 'Study area', 'CCTV', 'Near school', 'Laundry area'],
      house_rules: 'Curfew at 11:00 PM on weekdays.\nCooking allowed in the shared kitchen only.\nNo pets.\nKeep common areas clean.',
      created_at: daysAgo(100),
    },
  ].map((p) => ({ ...base, ...p, updated_at: p.created_at }))

  const photos = {
    [P.dapitan]: ['1555854877-bab0e564b8d5', '1540518614846-7eded433c457', '1586023492125-27b2c045efd7', '1570129477492-45c003edd2be'],
    [P.dipolog]: ['1522708323590-d24dbb6b0267', '1505691938895-1758d7feb511', '1502672260266-1c1ef2d93688', '1560448204-e02f11c3d0e2'],
  }
  let imgN = 100
  const property_images = Object.entries(photos).flatMap(([pid, list]) =>
    list.map((id, i) => ({ id: uid('c', ++imgN), property_id: pid, url: img(id), storage_path: null, sort_order: i, created_at: daysAgo(90) })),
  )

  let roomN = 100
  const R = (pid, room_number, room_type, monthly_rent, capacity, description) =>
    ({ id: uid('d', ++roomN), property_id: pid, room_number, room_type, monthly_rent, capacity, occupied: 0, held: 0, under_maintenance: false, description, is_archived: false, created_at: daysAgo(90), updated_at: daysAgo(90) })
  const rooms = [
    R(P.dapitan, '101', 'single', 3000, 1, 'Private single room with study desk, facing the garden.'),
    R(P.dapitan, '102', 'shared', 2300, 2, 'Two-person room with individual cabinets.'),
    R(P.dapitan, '103', 'bedspace', 1500, 4, 'Four-bed room with lockers and fans.'),
    R(P.dapitan, '104', 'studio', 6000, 2, 'Studio with private bathroom and kitchenette.'),
    R(P.dipolog, '201', 'single', 3500, 1, 'Air-conditioned single room with study desk.'),
    R(P.dipolog, '202', 'shared', 2500, 2, 'Shared room for two with built-in closet.'),
    R(P.dipolog, '203', 'bedspace', 1800, 4, 'Four-bed room with study tables.'),
    R(P.dipolog, '204', 'studio', 6500, 2, 'Studio with private bathroom and balcony.'),
  ]
  const room = (num) => rooms.find((r) => r.room_number === num)
  room('101').occupied = 1 // Tenant 1 (Dapitan)
  room('201').occupied = 1 // Tenant 2 (Dipolog)

  const tenancies = [
    { id: uid('e', 101), tenant_id: U.tenant1, room_id: room('101').id, property_id: P.dapitan, reservation_id: uid('f', 101), monthly_rent: 3000, start_date: dayOf(monthStart(-2), 1), end_date: null, status: 'active', created_at: daysAgo(70) },
    { id: uid('e', 102), tenant_id: U.tenant2, room_id: room('201').id, property_id: P.dipolog, reservation_id: uid('f', 102), monthly_rent: 3500, start_date: dayOf(monthStart(-1), 1), end_date: null, status: 'active', created_at: daysAgo(40) },
  ]
  const [t1, t2] = tenancies
  const reservations = [
    { id: uid('f', 101), tenant_id: U.tenant1, room_id: t1.room_id, property_id: P.dapitan, move_in_date: t1.start_date, hold_until: null, contact_phone: '09170003003', message: 'Hello! I am a student looking for a quiet room.', status: 'completed', landlord_remarks: null, created_at: daysAgo(80), updated_at: daysAgo(70) },
    { id: uid('f', 102), tenant_id: U.tenant2, room_id: t2.room_id, property_id: P.dipolog, move_in_date: t2.start_date, hold_until: null, contact_phone: '09170004004', message: null, status: 'completed', landlord_remarks: null, created_at: daysAgo(50), updated_at: daysAgo(40) },
  ]

  const bill = (n, t, offset, amount, paid) => {
    const m = monthStart(offset)
    return { id: uid('9', n), tenancy_id: t.id, tenant_id: t.tenant_id, property_id: t.property_id, billing_month: m, amount, amount_paid: paid, due_date: dayOf(m, 5), status: paid >= amount ? 'paid' : paid > 0 ? 'partially_paid' : 'unpaid', notes: null, reminder_sent_at: null, created_at: daysAgo(-offset * 30 + 30) }
  }
  const rental_bills = [
    bill(101, t1, -2, 3000, 3000), bill(102, t1, -1, 3000, 3000), bill(103, t1, 0, 3000, 1000),
    bill(104, t2, -1, 3500, 3500), bill(105, t2, 0, 3500, 0),
  ]
  const pay = (n, b, amount, method, status, reference_no, ago) =>
    ({ id: uid('8', n), bill_id: b.id, tenant_id: b.tenant_id, property_id: b.property_id, amount, method, reference_no, proof_path: null, status, remarks: null, recorded_by: null, verified_at: status === 'verified' ? daysAgo(ago - 1) : null, created_at: daysAgo(ago) })
  const payments = [
    pay(101, rental_bills[0], 3000, 'gcash', 'verified', 'DEMO-GC-100231', 62),
    pay(102, rental_bills[1], 3000, 'cash', 'verified', null, 32),
    pay(103, rental_bills[2], 1000, 'maya', 'verified', 'DEMO-MY-552190', 6),
    pay(104, rental_bills[2], 1000, 'gcash', 'pending', 'DEMO-GC-118842', 1),
    pay(105, rental_bills[3], 3500, 'bank_transfer', 'verified', 'DEMO-BT-77310', 30),
  ]

  const maintenance_requests = [
    { id: uid('7', 101), tenancy_id: t1.id, tenant_id: t1.tenant_id, property_id: t1.property_id, room_id: t1.room_id, category: 'internet', description: 'Wi-Fi signal is very weak in Room 101 during the evening.', photo_path: null, status: 'in_progress', landlord_remarks: 'Technician scheduled to install a repeater this week.', created_at: daysAgo(4), updated_at: daysAgo(2) },
    { id: uid('7', 102), tenancy_id: t2.id, tenant_id: t2.tenant_id, property_id: t2.property_id, room_id: t2.room_id, category: 'plumbing', description: 'Leaking faucet in the shared bathroom.', photo_path: null, status: 'pending', landlord_remarks: null, created_at: daysAgo(1), updated_at: daysAgo(1) },
  ]

  let nN = 100
  const N = (user_id, title, body, link, ago, is_read = false) => ({ id: uid('6', ++nN), user_id, title, body, link, is_read, created_at: daysAgo(ago) })
  const notifications = [
    N(U.tenant1, 'Payment verified', 'Your ₱1,000 Maya payment was verified.', '/tenant/payments', 5),
    N(U.tenant1, 'Maintenance update', 'Your internet request is now In progress.', '/tenant/maintenance', 2),
    N(U.dapitanLL, 'Payment submitted', 'Tenant 1 submitted a ₱1,000 GCash payment for verification.', '/landlord/payments', 1),
    N(U.dipologLL, 'New maintenance request', 'Tenant 2 reported a plumbing concern.', '/landlord/maintenance', 1),
  ]

  return { users, properties, property_images, rooms, reservations, tenancies, rental_bills, payments, maintenance_requests, move_out_requests: [], notifications }
}
