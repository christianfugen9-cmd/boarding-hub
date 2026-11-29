// FICTIONAL demonstration data — all people, properties, payments and figures are made up.
// Used by local demo mode and by scripts/generate-seed.mjs to produce supabase/seed.sql.
// Images: Unsplash photos (free to use under the Unsplash License).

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
const dateFromToday = (n) => {
  const { y, m, d } = manilaToday()
  const dt = new Date(Date.UTC(y, m - 1, d + n))
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`
}

export const DEMO_PASSWORD = 'Demo1234!'

export function buildDemoData() {
  const U = {
    admin: uid('a', 1), landlordA: uid('a', 2), landlordB: uid('a', 3),
    andrea: uid('a', 4), paolo: uid('a', 5), miguel: uid('a', 6), carla: uid('a', 7),
  }
  const users = [
    { id: U.admin, email: 'admin@demo.boardinghub.ph', full_name: 'Platform Admin (Demo)', phone: '09170000001', role: 'admin' },
    { id: U.landlordA, email: 'landlord@demo.boardinghub.ph', full_name: 'Ramon Villanueva (Demo)', phone: '09171234501', role: 'landlord' },
    { id: U.landlordB, email: 'landlord2@demo.boardinghub.ph', full_name: 'Teresita Ocampo (Demo)', phone: '09181234502', role: 'landlord' },
    { id: U.andrea, email: 'tenant@demo.boardinghub.ph', full_name: 'Andrea Santos (Demo)', phone: '09191234503', role: 'tenant' },
    { id: U.paolo, email: 'tenant2@demo.boardinghub.ph', full_name: 'Paolo Lim (Demo)', phone: '09201234504', role: 'tenant' },
    { id: U.miguel, email: 'tenant3@demo.boardinghub.ph', full_name: 'Miguel Reyes (Demo)', phone: '09211234505', role: 'tenant' },
    { id: U.carla, email: 'tenant4@demo.boardinghub.ph', full_name: 'Carla Mendoza (Demo)', phone: '09221234506', role: 'tenant' },
  ].map((u, i) => ({ ...u, status: 'active', is_demo: true, created_at: daysAgo(120 - i) }))

  const P = [1, 2, 3, 4, 5, 6].map((n) => uid('b', n))
  const base = { status: 'published', is_demo: true, admin_remarks: null }
  const properties = [
    {
      id: P[0], landlord_id: U.landlordA, name: 'Casa Verde Boarding House', city: 'Dipolog City',
      address: 'Purok 3, Brgy. Miputak, Dipolog City, Zamboanga del Norte',
      description: 'A quiet, well-kept boarding house a short walk from schools and the city proper. Bright rooms, a shared study area and a caretaker on site.',
      contact_phone: '09171234501', contact_email: 'casaverde@demo.boardinghub.ph',
      amenities: ['Wi-Fi', 'Electric fan', 'Shared bathroom', 'Study area', 'CCTV', 'Water included', 'Near school'],
      house_rules: 'Quiet hours from 10:00 PM to 6:00 AM.\nNo smoking inside the building.\nVisitors allowed in the lobby until 8:00 PM.\nKeep common areas clean.',
      created_at: daysAgo(110),
    },
    {
      id: P[1], landlord_id: U.landlordA, name: 'Sunrise Student Residences', city: 'Dipolog City',
      address: 'Lot 12, Brgy. Turno, Dipolog City, Zamboanga del Norte',
      description: 'Modern student residence with air-conditioned rooms, fast Wi-Fi and a shared kitchen. Ideal for college students who want comfort and focus.',
      contact_phone: '09171234501', contact_email: 'sunrise@demo.boardinghub.ph',
      amenities: ['Wi-Fi', 'Air conditioning', 'Kitchen access', 'Laundry area', 'Study area', 'CCTV'],
      house_rules: 'Curfew at 11:00 PM on weekdays.\nCooking allowed in the shared kitchen only.\nNo pets.',
      created_at: daysAgo(100),
    },
    {
      id: P[2], landlord_id: U.landlordB, name: 'Lighthouse Bedspace', city: 'Dapitan City',
      address: 'Purok 5, Brgy. Potol, Dapitan City, Zamboanga del Norte',
      description: 'Budget-friendly bedspace near the coast with a breezy common lounge. Great for students and young professionals on a tight budget.',
      contact_phone: '09181234502', contact_email: 'lighthouse@demo.boardinghub.ph',
      amenities: ['Wi-Fi', 'Electric fan', 'Shared bathroom', 'Water included', 'Laundry area'],
      house_rules: 'Lights out in shared rooms by 11:00 PM.\nLockers provided — bring your own padlock.\nNo overnight visitors.',
      created_at: daysAgo(95),
    },
    {
      id: P[3], landlord_id: U.landlordB, name: 'Bayside Studio Suites', city: 'Dapitan City',
      address: 'Brgy. Taguilon, Dapitan City, Zamboanga del Norte',
      description: 'Private studio-type rooms with their own bathroom and kitchenette. A comfortable option for working students and professionals.',
      contact_phone: '09181234502', contact_email: 'bayside@demo.boardinghub.ph',
      amenities: ['Wi-Fi', 'Air conditioning', 'Private bathroom', 'Kitchen access', 'Parking', 'CCTV', 'Curfew-free'],
      house_rules: 'Electricity is sub-metered and billed separately.\nNo loud music after 10:00 PM.\nTwo months advance, one month deposit.',
      created_at: daysAgo(90),
    },
    {
      id: P[4], landlord_id: U.landlordA, name: 'Greenleaf Ladies Dormitory', city: 'Dipolog City',
      address: 'Purok 1, Brgy. Estaka, Dipolog City, Zamboanga del Norte',
      description: 'A safe, female-only dormitory with 24/7 CCTV and a resident house mother. Clean shared rooms and a cozy study lounge.',
      contact_phone: '09171234501', contact_email: 'greenleaf@demo.boardinghub.ph',
      amenities: ['Wi-Fi', 'Electric fan', 'Shared bathroom', 'Study area', 'CCTV', 'Water included', 'Electricity included'],
      house_rules: 'Female tenants only.\nCurfew at 10:00 PM.\nMale visitors allowed in the receiving area only.',
      created_at: daysAgo(85),
    },
    {
      id: P[5], landlord_id: U.landlordB, name: 'Dapitan Heritage Rooms', city: 'Dapitan City',
      address: 'Brgy. Sta. Cruz, Dapitan City, Zamboanga del Norte',
      description: 'Charming rooms in a renovated family home near the town plaza. Single and shared rooms with a homey atmosphere.',
      contact_phone: '09181234502', contact_email: 'heritage@demo.boardinghub.ph',
      amenities: ['Wi-Fi', 'Electric fan', 'Shared bathroom', 'Kitchen access', 'Near school'],
      house_rules: 'Curfew at 10:30 PM.\nShared kitchen must be cleaned after use.\nNo smoking.',
      created_at: daysAgo(80),
    },
  ].map((p) => ({ ...base, ...p, updated_at: p.created_at }))

  const photos = [
    ['1522708323590-d24dbb6b0267', '1505691938895-1758d7feb511', '1484154218962-a197022b5858'],
    ['1502672260266-1c1ef2d93688', '1560448204-e02f11c3d0e2', '1493809842364-78817add7ffb'],
    ['1555854877-bab0e564b8d5', '1540518614846-7eded433c457', '1586023492125-27b2c045efd7'],
    ['1554995207-c18c203602cb', '1600607687939-ce8a6c25118c', '1631049307264-da0ec9d70304'],
    ['1513694203232-719a280e022f', '1595526114035-0d45ed16cfbf', '1567767292278-a4f21aa2d36e'],
    ['1570129477492-45c003edd2be', '1598928506311-c55ded91a20c', '1615874959474-d609969a20ed'],
  ]
  let imgN = 0
  const property_images = photos.flatMap((list, pi) =>
    list.map((id, i) => ({ id: uid('c', ++imgN), property_id: P[pi], url: img(id), storage_path: null, sort_order: i, created_at: daysAgo(80) })),
  )

  let roomN = 0
  const R = (pi, room_number, room_type, monthly_rent, capacity, description) =>
    ({ id: uid('d', ++roomN), property_id: P[pi], room_number, room_type, monthly_rent, capacity, occupied: 0, held: 0, description, is_archived: false, created_at: daysAgo(80), updated_at: daysAgo(80) })
  const rooms = [
    R(0, '101', 'single', 3500, 1, 'Private single room with study desk and window.'),
    R(0, '102', 'shared', 2500, 2, 'Two-person room with individual cabinets.'),
    R(0, '103', 'bedspace', 1800, 4, 'Four-bed room with lockers.'),
    R(1, '201', 'single', 4500, 1, 'Air-conditioned single room.'),
    R(1, '202', 'shared', 3200, 2, 'Air-conditioned shared room for two.'),
    R(1, '203', 'studio', 6500, 2, 'Studio with private bathroom and kitchenette.'),
    R(2, 'A', 'bedspace', 1500, 6, 'Six-bed dorm with lockers and fans.'),
    R(2, 'B', 'bedspace', 1500, 6, 'Six-bed dorm near the lounge.'),
    R(3, 'S1', 'studio', 7000, 2, 'Studio with queen bed, kitchenette and private bath.'),
    R(3, 'S2', 'studio', 7500, 2, 'Corner studio with balcony.'),
    R(4, 'G1', 'shared', 2200, 3, 'Three-person room with bunk beds.'),
    R(4, 'G2', 'bedspace', 1700, 4, 'Four-bed room with study tables.'),
    R(5, 'H1', 'single', 3000, 1, 'Cozy single room facing the garden.'),
    R(5, 'H2', 'shared', 2300, 2, 'Shared room for two with built-in closet.'),
  ]
  const room = (num) => rooms.find((r) => r.room_number === num)

  // Tenancies (occupied counts must match)
  const tenancies = [
    { id: uid('e', 1), tenant_id: U.andrea, room_id: room('102').id, property_id: P[0], reservation_id: uid('f', 1), monthly_rent: 2500, start_date: dayOf(monthStart(-2), 1), end_date: null, status: 'active', created_at: daysAgo(70) },
    { id: uid('e', 2), tenant_id: U.paolo, room_id: room('103').id, property_id: P[0], reservation_id: uid('f', 2), monthly_rent: 1800, start_date: dayOf(monthStart(-1), 1), end_date: null, status: 'active', created_at: daysAgo(40) },
  ]
  room('102').occupied = 1
  room('103').occupied = 1
  room('201').held = 1 // Carla's approved reservation holds one space

  const reservations = [
    { id: uid('f', 1), tenant_id: U.andrea, room_id: room('102').id, property_id: P[0], move_in_date: tenancies[0].start_date, contact_phone: '09191234503', message: 'Hello! I am a 2nd-year student nearby.', status: 'completed', landlord_remarks: null, created_at: daysAgo(80), updated_at: daysAgo(70) },
    { id: uid('f', 2), tenant_id: U.paolo, room_id: room('103').id, property_id: P[0], move_in_date: tenancies[1].start_date, contact_phone: '09201234504', message: null, status: 'completed', landlord_remarks: null, created_at: daysAgo(50), updated_at: daysAgo(40) },
    { id: uid('f', 3), tenant_id: U.carla, room_id: room('201').id, property_id: P[1], move_in_date: dateFromToday(7), contact_phone: '09221234506', message: 'Can I move in next week?', status: 'approved', landlord_remarks: 'Approved. See you soon!', created_at: daysAgo(5), updated_at: daysAgo(3) },
    { id: uid('f', 4), tenant_id: U.miguel, room_id: room('101').id, property_id: P[0], move_in_date: dateFromToday(14), contact_phone: '09211234505', message: 'Looking for a quiet room for this semester.', status: 'pending', landlord_remarks: null, created_at: daysAgo(1), updated_at: daysAgo(1) },
  ]

  const bill = (n, t, offset, amount, paid) => {
    const m = monthStart(offset)
    return { id: uid('9', n), tenancy_id: t.id, tenant_id: t.tenant_id, property_id: t.property_id, billing_month: m, amount, amount_paid: paid, due_date: dayOf(m, 5), status: paid >= amount ? 'paid' : paid > 0 ? 'partially_paid' : 'unpaid', notes: null, created_at: daysAgo(-offset * 30 + 30) }
  }
  const [ta, tp] = tenancies
  const rental_bills = [
    bill(1, ta, -2, 2500, 2500), bill(2, ta, -1, 2500, 2500), bill(3, ta, 0, 2500, 1000),
    bill(4, tp, -1, 1800, 1800), bill(5, tp, 0, 1800, 0),
  ]
  const pay = (n, b, amount, method, status, reference_no, ago) =>
    ({ id: uid('8', n), bill_id: b.id, tenant_id: b.tenant_id, property_id: b.property_id, amount, method, reference_no, proof_path: null, status, remarks: null, recorded_by: null, verified_at: status === 'verified' ? daysAgo(ago - 1) : null, created_at: daysAgo(ago) })
  const payments = [
    pay(1, rental_bills[0], 2500, 'gcash', 'verified', 'DEMO-GC-100231', 62),
    pay(2, rental_bills[1], 2500, 'cash', 'verified', null, 32),
    pay(3, rental_bills[2], 1000, 'maya', 'verified', 'DEMO-MY-552190', 6),
    pay(4, rental_bills[2], 1500, 'gcash', 'pending', 'DEMO-GC-118842', 1),
    pay(5, rental_bills[3], 1800, 'bank_transfer', 'verified', 'DEMO-BT-77310', 30),
  ]

  const maintenance_requests = [
    { id: uid('7', 1), tenancy_id: ta.id, tenant_id: ta.tenant_id, property_id: ta.property_id, room_id: ta.room_id, category: 'internet', description: 'Wi-Fi signal is very weak in Room 102 during the evening.', photo_path: null, status: 'in_progress', landlord_remarks: 'Technician scheduled to install a repeater this week.', created_at: daysAgo(4), updated_at: daysAgo(2) },
    { id: uid('7', 2), tenancy_id: ta.id, tenant_id: ta.tenant_id, property_id: ta.property_id, room_id: ta.room_id, category: 'plumbing', description: 'Leaking faucet in the shared bathroom.', photo_path: null, status: 'resolved', landlord_remarks: 'Faucet replaced.', created_at: daysAgo(25), updated_at: daysAgo(23) },
    { id: uid('7', 3), tenancy_id: tp.id, tenant_id: tp.tenant_id, property_id: tp.property_id, room_id: tp.room_id, category: 'furniture', description: 'Upper bunk ladder is loose.', photo_path: null, status: 'pending', landlord_remarks: null, created_at: daysAgo(1), updated_at: daysAgo(1) },
  ]

  let nN = 0
  const N = (user_id, title, body, link, ago, is_read = false) => ({ id: uid('6', ++nN), user_id, title, body, link, is_read, created_at: daysAgo(ago) })
  const notifications = [
    N(U.andrea, 'Payment verified', 'Your ₱1,000 Maya payment was verified.', '/tenant/payments', 5),
    N(U.andrea, 'Maintenance update', 'Your internet request is now In progress.', '/tenant/maintenance', 2),
    N(U.landlordA, 'New reservation request', 'Miguel Reyes requested Room 101 at Casa Verde.', '/landlord/reservations', 1),
    N(U.landlordA, 'Payment submitted', 'Andrea Santos submitted a ₱1,500 GCash payment.', '/landlord/payments', 1),
    N(U.carla, 'Reservation approved', 'Your reservation for Room 201 at Sunrise was approved.', '/tenant/reservations', 3),
  ]

  return { users, properties, property_images, rooms, reservations, tenancies, rental_bills, payments, maintenance_requests, notifications }
}
