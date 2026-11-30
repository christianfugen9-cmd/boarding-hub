// LOCAL DEMO BACKEND — runs entirely in this browser using localStorage and fictional data.
// It mirrors the business rules enforced by the Supabase SQL functions, but it is NOT a
// secured backend: anyone with access to the browser can modify its data.
import { buildDemoData, DEMO_PASSWORD, HOLD_DAYS } from './demoData'
import { enrichProperty, availableOf, billStatusFrom } from './shape'
import { compressImage, blobToDataUrl } from '../lib/image'

const DB_KEY = 'bh_demo_db_v2'
const SESSION_KEY = 'bh_demo_session_v1'
const LATENCY = import.meta.env?.MODE === 'test' ? 0 : 120

const mem = new Map()
const hasLS = () => { try { return typeof localStorage !== 'undefined' } catch { return false } }
const store = {
  get: (k) => (hasLS() ? localStorage.getItem(k) : mem.get(k) ?? null),
  set: (k, v) => (hasLS() ? localStorage.setItem(k, v) : mem.set(k, v)),
  remove: (k) => (hasLS() ? localStorage.removeItem(k) : mem.delete(k)),
}

let cache = null
const listeners = new Set()
const emit = async () => { const s = await getSession(); listeners.forEach((cb) => cb(s)) }

const fail = (msg) => { throw new Error(msg) }
const delay = () => (LATENCY ? new Promise((r) => setTimeout(r, LATENCY)) : Promise.resolve())
const newId = () => globalThis.crypto.randomUUID()
const now = () => new Date().toISOString()
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date())
const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
const fmtDay = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

async function hash(pw) {
  if (globalThis.crypto?.subtle) {
    const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode('bh-demo:' + pw))
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
  }
  let h = 2166136261 // FNV-1a fallback for insecure contexts
  for (const c of 'bh-demo:' + pw) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return 'f' + (h >>> 0).toString(16)
}

async function db() {
  if (cache) return cache
  const raw = store.get(DB_KEY)
  if (raw) {
    try { cache = JSON.parse(raw); return cache } catch { /* reseed */ }
  }
  const data = buildDemoData()
  const h = await hash(DEMO_PASSWORD)
  data.users = data.users.map((u) => ({ ...u, password_hash: h }))
  cache = data
  save()
  return cache
}
function save() {
  try { store.set(DB_KEY, JSON.stringify(cache)) } catch {
    fail('Demo storage is full. Use smaller images or reset the demo data.')
  }
}
export async function resetDemo() {
  cache = null
  store.remove(DB_KEY)
  store.remove(SESSION_KEY)
  await emit()
}

const pub = (u) => u && { id: u.id, full_name: u.full_name, email: u.email, phone: u.phone, public_phone: u.public_phone || null, public_email: u.public_email || null, role: u.role, status: u.status, is_demo: !!u.is_demo, created_at: u.created_at }
async function me() {
  const id = store.get(SESSION_KEY)
  if (!id) return null
  const u = (await db()).users.find((x) => x.id === id)
  return u && u.status === 'active' ? u : null
}
async function ctx(...roles) {
  await delay()
  const u = await me()
  if (!u) fail('Please log in to continue.')
  if (roles.length && !roles.includes(u.role)) fail('You are not allowed to perform this action.')
  const d = await db()
  housekeep(d)
  return { d, u }
}

// Mirrors public._housekeeping(): expire stale reservations and send rent reminders.
function housekeep(d) {
  const t = today()
  let changed = false
  for (const r of d.reservations) {
    const prop = d.properties.find((p) => p.id === r.property_id)
    if (r.status === 'approved' && (r.hold_until || addDays(r.move_in_date, HOLD_DAYS)) < t) {
      const room = d.rooms.find((x) => x.id === r.room_id)
      room.held = Math.max(0, room.held - 1)
      Object.assign(r, { status: 'expired', updated_at: now() })
      notify(d, r.tenant_id, 'Reservation expired', `Your approved reservation at ${prop.name} expired because move-in was not confirmed in time. Your current room, if any, is not affected.`, '/tenant/reservations')
      notify(d, prop.landlord_id, 'Reservation expired', `A held space at ${prop.name} was released because move-in was not confirmed in time.`, '/landlord/reservations')
      changed = true
    } else if (r.status === 'pending' && r.move_in_date < t) {
      Object.assign(r, { status: 'expired', landlord_remarks: r.landlord_remarks || 'Expired: not reviewed before the requested move-in date.', updated_at: now() })
      notify(d, r.tenant_id, 'Reservation expired', `Your request at ${prop.name} expired because it was not reviewed before your move-in date.`, '/tenant/reservations')
      notify(d, prop.landlord_id, 'Reservation expired', `A pending request at ${prop.name} expired without a decision.`, '/landlord/reservations')
      changed = true
    }
  }
  for (const b of d.rental_bills) {
    if (b.status !== 'paid' && !b.reminder_sent_at && b.due_date >= t && b.due_date <= addDays(t, 3)) {
      b.reminder_sent_at = now()
      notify(d, b.tenant_id, 'Rent due soon', `Your rent (balance ₱${(Number(b.amount) - Number(b.amount_paid)).toLocaleString()}) is due on ${fmtDay(b.due_date)}.`, '/tenant/payments')
      changed = true
    }
  }
  if (changed) save()
}
export async function runHousekeeping() { housekeep(await db()) }

// ---- join helpers (mirror Supabase nested selects) ----
const roomLite = (d, id) => { const r = d.rooms.find((x) => x.id === id); return r && { id: r.id, room_number: r.room_number, room_type: r.room_type, monthly_rent: r.monthly_rent, capacity: r.capacity } }
const propLite = (d, id) => { const p = d.properties.find((x) => x.id === id); return p && { id: p.id, name: p.name, city: p.city, address: p.address, landlord_id: p.landlord_id, contact_phone: p.contact_phone, contact_email: p.contact_email } }
const userLite = (d, id) => { const u = pub(d.users.find((x) => x.id === id)); return u && { id: u.id, full_name: u.full_name, email: u.email, phone: u.phone } }
const fullProperty = (d, p, opts) => enrichProperty({
  ...p,
  property_images: d.property_images.filter((i) => i.property_id === p.id),
  rooms: d.rooms.filter((r) => r.property_id === p.id),
}, opts)
const withRes = (d, r) => ({ ...r, room: roomLite(d, r.room_id), property: propLite(d, r.property_id), tenant: userLite(d, r.tenant_id) })
const withTen = (d, t) => ({ ...t, room: roomLite(d, t.room_id), property: propLite(d, t.property_id), tenant: userLite(d, t.tenant_id) })
/** Mirrors public.property_contact(): the owner's PUBLIC contact, looked up by landlord_id. */
const contactOf = (d, propertyId) => {
  const p = d.properties.find((x) => x.id === propertyId)
  const u = p && d.users.find((x) => x.id === p.landlord_id && x.status === 'active')
  return u ? { landlord_id: u.id, full_name: u.full_name, phone: u.public_phone || null, email: u.public_email || null } : null
}
const withMoveOut = (d, m) => ({ ...m, room: roomLite(d, m.room_id), property: propLite(d, m.property_id), tenant: userLite(d, m.tenant_id), tenancy: d.tenancies.find((t) => t.id === m.tenancy_id) })
const isTenantOf = (d, u, propertyId) => d.tenancies.some((t) => t.tenant_id === u.id && t.property_id === propertyId) || d.reservations.some((r) => r.tenant_id === u.id && r.property_id === propertyId)
const withBill = (d, b) => ({ ...b, tenant: userLite(d, b.tenant_id), property: propLite(d, b.property_id), payments: d.payments.filter((p) => p.bill_id === b.id).sort(newest) })
const withPay = (d, p) => { const b = d.rental_bills.find((x) => x.id === p.bill_id); return { ...p, tenant: userLite(d, p.tenant_id), property: propLite(d, p.property_id), bill: b && { id: b.id, billing_month: b.billing_month, amount: b.amount, amount_paid: b.amount_paid, due_date: b.due_date } } }
const withMaint = (d, m) => ({ ...m, tenant: userLite(d, m.tenant_id), property: propLite(d, m.property_id), room: roomLite(d, m.room_id) })
const newest = (a, b) => String(b.created_at).localeCompare(String(a.created_at))
const owns = (d, u, propertyId) => d.properties.find((p) => p.id === propertyId)?.landlord_id === u.id
const notify = (d, user_id, title, body, link) => d.notifications.push({ id: newId(), user_id, title, body, link, is_read: false, created_at: now() })
const firstName = (d, id) => (d.users.find((u) => u.id === id)?.full_name || 'A tenant').replace(' (Demo)', '')

async function toDataUrl(file) {
  if (!file) return null
  return blobToDataUrl(await compressImage(file, 1200, 0.72))
}

// ================= AUTH =================
export async function getSession() {
  const u = await me()
  return u ? { user: { id: u.id, email: u.email }, profile: pub(u) } : null
}
export function onAuthStateChange(cb) { listeners.add(cb); return () => listeners.delete(cb) }

export async function signIn({ email, password }) {
  await delay()
  const d = await db()
  const u = d.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
  if (!u || u.password_hash !== (await hash(password))) fail('Invalid email or password.')
  if (u.status !== 'active') fail('This account is suspended. Contact the administrator.')
  store.set(SESSION_KEY, u.id)
  await emit()
  return pub(u)
}
export async function signUp({ full_name, email, phone, password, role }) {
  await delay()
  const d = await db()
  if (!['tenant', 'landlord'].includes(role)) fail('Invalid account type.') // admin cannot be self-assigned
  if (d.users.some((x) => x.email.toLowerCase() === email.trim().toLowerCase())) fail('An account with this email already exists.')
  const u = { id: newId(), email: email.trim().toLowerCase(), full_name: full_name.trim(), phone, role, status: 'active', is_demo: false, created_at: now(), password_hash: await hash(password) }
  d.users.push(u)
  save()
  store.set(SESSION_KEY, u.id)
  await emit()
  return { needsVerification: false }
}
export async function signOut() { store.remove(SESSION_KEY); await emit() }
// Demo only: no email is sent, so the reset page is allowed to act for the requested account.
const RESET_KEY = 'bh_demo_reset_v1'
export async function requestPasswordReset(email) {
  await delay()
  const u = (await db()).users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
  if (u) store.set(RESET_KEY, u.id)
  else store.remove(RESET_KEY)
  return { demo: true }
}
export const canResetPassword = () => !!(store.get(RESET_KEY) || store.get(SESSION_KEY))
export async function updatePassword(password) {
  await delay()
  const d = await db()
  const id = store.get(RESET_KEY) || store.get(SESSION_KEY)
  const u = d.users.find((x) => x.id === id)
  if (!u) fail('Request a password reset first.')
  u.password_hash = await hash(password)
  store.remove(RESET_KEY)
  save()
}
export async function updateProfile({ full_name, phone, public_phone, public_email }) {
  const { d, u } = await ctx()
  const extra = u.role === 'landlord' && public_phone !== undefined ? { public_phone: public_phone || null, public_email: public_email?.trim() || null } : {}
  Object.assign(d.users.find((x) => x.id === u.id), { full_name: full_name.trim(), phone }, extra)
  save()
  await emit()
}

// ================= PUBLIC =================
export async function listProperties() {
  await delay()
  const d = await db()
  housekeep(d)
  return d.properties.filter((p) => p.status === 'published').map((p) => fullProperty(d, p))
}
export async function getProperty(id) {
  await delay()
  const d = await db()
  const p = d.properties.find((x) => x.id === id)
  if (!p) return null
  housekeep(d)
  const u = await me()
  if (p.status !== 'published' && !(u && (u.role === 'admin' || p.landlord_id === u.id || isTenantOf(d, u, p.id)))) return null
  return { ...fullProperty(d, p), landlord_contact: contactOf(d, p.id) }
}

// ================= TENANT =================
export async function createReservation({ room_id, move_in_date, contact_phone, message }) {
  const { d, u } = await ctx('tenant')
  const room = d.rooms.find((r) => r.id === room_id)
  const prop = room && d.properties.find((p) => p.id === room.property_id)
  if (!room || room.is_archived || prop?.status !== 'published') fail('This room is not available for reservation.')
  if (room.under_maintenance) fail('This room is under maintenance and is not accepting reservations.')
  if (!move_in_date || move_in_date < today()) fail('Choose a move-in date from today onward.')
  const active = d.tenancies.find((t) => t.tenant_id === u.id && t.status === 'active')
  if (active) {
    if (active.room_id === room_id) fail('You already live in this room.')
    if (move_in_date <= today()) fail('You still have an active room. Choose a future move-in date (after today) for your new room.')
  }
  if (d.reservations.some((r) => r.tenant_id === u.id && ['pending', 'approved'].includes(r.status))) fail('You already have an open reservation. Cancel it or wait until it is completed before reserving another room.')
  if (availableOf(room) < 1) fail('This room is fully booked.')
  const r = { id: newId(), tenant_id: u.id, room_id, property_id: prop.id, move_in_date, hold_until: null, contact_phone, message: message?.trim() || null, status: 'pending', landlord_remarks: null, created_at: now(), updated_at: now() }
  d.reservations.push(r)
  notify(d, prop.landlord_id, 'New reservation request', `${firstName(d, u.id)} requested Room ${room.room_number} at ${prop.name} for ${fmtDay(move_in_date)}.`, '/landlord/reservations')
  save()
  return r
}
export async function myReservations() {
  const { d, u } = await ctx('tenant')
  return d.reservations.filter((r) => r.tenant_id === u.id).sort(newest).map((r) => withRes(d, r))
}
export async function cancelReservation(id) {
  const { d, u } = await ctx('tenant', 'landlord')
  const r = d.reservations.find((x) => x.id === id)
  if (!r || !(r.tenant_id === u.id || owns(d, u, r.property_id))) fail('Reservation not found.')
  if (!['pending', 'approved'].includes(r.status)) fail('Only pending or approved reservations can be cancelled.')
  if (r.status === 'approved') { const room = d.rooms.find((x) => x.id === r.room_id); room.held = Math.max(0, room.held - 1) }
  Object.assign(r, { status: 'cancelled', updated_at: now() })
  const prop = d.properties.find((p) => p.id === r.property_id)
  if (u.id === r.tenant_id) notify(d, prop.landlord_id, 'Reservation cancelled', `${firstName(d, u.id)} cancelled a reservation at ${prop.name}.`, '/landlord/reservations')
  else notify(d, r.tenant_id, 'Reservation cancelled', `Your reservation at ${prop.name} was cancelled by the landlord.`, '/tenant/reservations')
  save()
}
export async function myTenancy() {
  const { d, u } = await ctx('tenant')
  const t = d.tenancies.find((x) => x.tenant_id === u.id && x.status === 'active')
  return t ? { ...withTen(d, t), landlord_contact: contactOf(d, t.property_id) } : null
}
export async function myTenancies() {
  const { d, u } = await ctx('tenant')
  return d.tenancies.filter((t) => t.tenant_id === u.id).sort((a, b) => String(b.start_date).localeCompare(String(a.start_date))).map((t) => withTen(d, t))
}
export async function myMoveOuts() {
  const { d, u } = await ctx('tenant')
  return d.move_out_requests.filter((m) => m.tenant_id === u.id).sort(newest).map((m) => withMoveOut(d, m))
}
export async function requestMoveOut({ requested_move_out_date, reason, remarks }) {
  const { d, u } = await ctx('tenant')
  const t = d.tenancies.find((x) => x.tenant_id === u.id && x.status === 'active')
  if (!t) fail('You need an active room to request a move-out.')
  if (!requested_move_out_date || requested_move_out_date < today()) fail('Choose a move-out date from today onward.')
  if (!reason || reason.trim().length < 3) fail('Tell your landlord the reason for moving out.')
  if (d.move_out_requests.some((m) => m.tenancy_id === t.id && ['pending', 'approved'].includes(m.status))) fail('You already have an open move-out request.')
  const prop = d.properties.find((p) => p.id === t.property_id)
  const room = d.rooms.find((r) => r.id === t.room_id)
  const m = { id: newId(), tenancy_id: t.id, tenant_id: u.id, landlord_id: prop.landlord_id, property_id: t.property_id, room_id: t.room_id, requested_move_out_date, actual_move_out_date: null, reason: reason.trim().slice(0, 500), remarks: remarks?.trim().slice(0, 1000) || null, landlord_remarks: null, status: 'pending', reviewed_at: null, completed_at: null, created_at: now(), updated_at: now() }
  d.move_out_requests.push(m)
  notify(d, prop.landlord_id, 'New move-out request', `${firstName(d, u.id)} requested to move out of Room ${room.room_number} at ${prop.name} on ${fmtDay(requested_move_out_date)}.`, '/landlord/move-outs')
  save()
  return m
}
export async function cancelMoveOut(id) {
  const { d, u } = await ctx('tenant')
  const m = d.move_out_requests.find((x) => x.id === id && x.tenant_id === u.id)
  if (!m) fail('Move-out request not found.')
  if (!['pending', 'approved'].includes(m.status)) fail('Only pending or approved move-out requests can be cancelled.')
  Object.assign(m, { status: 'cancelled', updated_at: now() })
  notify(d, m.landlord_id, 'Move-out cancelled', `${firstName(d, u.id)} cancelled their move-out request.`, '/landlord/move-outs')
  save()
}
export async function myBills() {
  const { d, u } = await ctx('tenant')
  return d.rental_bills.filter((b) => b.tenant_id === u.id).sort((a, b) => b.billing_month.localeCompare(a.billing_month)).map((b) => withBill(d, b))
}
export async function submitPayment({ bill_id, amount, method, reference_no, file }) {
  const { d, u } = await ctx('tenant')
  const b = d.rental_bills.find((x) => x.id === bill_id && x.tenant_id === u.id)
  if (!b) fail('Bill not found.')
  amount = Number(amount)
  if (!(amount > 0)) fail('Enter an amount greater than zero.')
  if (!['cash', 'gcash', 'maya', 'bank_transfer'].includes(method)) fail('Choose a valid payment method.')
  if (method !== 'cash' && !reference_no?.trim()) fail('Enter the reference number from your receipt.')
  const pending = d.payments.filter((p) => p.bill_id === b.id && p.status === 'pending').reduce((s, p) => s + Number(p.amount), 0)
  if (amount > Number(b.amount) - Number(b.amount_paid) - pending) fail('Amount exceeds the remaining balance (including payments awaiting verification).')
  const p = { id: newId(), bill_id, tenant_id: u.id, property_id: b.property_id, amount, method, reference_no: reference_no?.trim() || null, proof_path: await toDataUrl(file), status: 'pending', remarks: null, recorded_by: null, verified_at: null, created_at: now() }
  d.payments.push(p)
  const prop = d.properties.find((x) => x.id === b.property_id)
  notify(d, prop.landlord_id, 'Payment submitted', `${firstName(d, u.id)} submitted a ₱${amount.toLocaleString()} payment for verification.`, '/landlord/payments')
  save()
  return p
}
export async function myMaintenance() {
  const { d, u } = await ctx('tenant')
  return d.maintenance_requests.filter((m) => m.tenant_id === u.id).sort(newest).map((m) => withMaint(d, m))
}
export async function createMaintenance({ category, description, file }) {
  const { d, u } = await ctx('tenant')
  const t = d.tenancies.find((x) => x.tenant_id === u.id && x.status === 'active')
  if (!t) fail('Only tenants with an active room can submit maintenance requests.')
  if (!['water', 'electricity', 'internet', 'furniture', 'plumbing', 'other'].includes(category)) fail('Choose a category.')
  if (!description || description.trim().length < 10) fail('Describe the concern in at least 10 characters.')
  const m = { id: newId(), tenancy_id: t.id, tenant_id: u.id, property_id: t.property_id, room_id: t.room_id, category, description: description.trim(), photo_path: await toDataUrl(file), status: 'pending', landlord_remarks: null, created_at: now(), updated_at: now() }
  d.maintenance_requests.push(m)
  notify(d, d.properties.find((p) => p.id === t.property_id).landlord_id, 'New maintenance request', `${firstName(d, u.id)} reported a ${category} concern.`, '/landlord/maintenance')
  save()
  return m
}

// ================= LANDLORD =================
export async function landlordProperties() {
  const { d, u } = await ctx('landlord')
  return d.properties.filter((p) => p.landlord_id === u.id).sort(newest).map((p) => fullProperty(d, p, { includeArchived: true }))
}
const PROPERTY_FIELDS = ['name', 'address', 'city', 'description', 'amenities', 'house_rules'] // contact comes from the landlord profile
export async function saveProperty(data, { newFiles = [], removeImageIds = [] } = {}) {
  const { d, u } = await ctx('landlord')
  const fields = Object.fromEntries(PROPERTY_FIELDS.map((k) => [k, data[k]]))
  if (!fields.name?.trim() || !fields.address?.trim()) fail('Property name and address are required.')
  let p
  if (data.id) {
    p = d.properties.find((x) => x.id === data.id)
    if (!p || p.landlord_id !== u.id) fail('Property not found.')
    Object.assign(p, fields, { updated_at: now() })
  } else {
    p = { id: newId(), landlord_id: u.id, ...fields, status: 'pending', is_demo: false, admin_remarks: null, created_at: now(), updated_at: now() }
    d.properties.push(p)
    d.users.filter((x) => x.role === 'admin').forEach((a) => notify(d, a.id, 'Listing awaiting review', `${p.name} was submitted for approval.`, '/admin/properties'))
  }
  d.property_images = d.property_images.filter((i) => !(i.property_id === p.id && removeImageIds.includes(i.id)))
  let order = d.property_images.filter((i) => i.property_id === p.id).length
  for (const f of newFiles) d.property_images.push({ id: newId(), property_id: p.id, url: await toDataUrl(f), storage_path: null, sort_order: order++, created_at: now() })
  save()
  return p.id
}
export async function setPropertyStatus(id, status, remarks = null) {
  const { d, u } = await ctx('landlord', 'admin')
  const p = d.properties.find((x) => x.id === id)
  if (!p) fail('Property not found.')
  if (u.role === 'landlord') {
    if (p.landlord_id !== u.id) fail('Property not found.')
    if (status === 'archived') {
      if (d.tenancies.some((t) => t.property_id === id && t.status === 'active')) fail('End all active tenancies before archiving this property.')
    } else if (status === 'pending') {
      if (!['unpublished', 'rejected', 'archived'].includes(p.status)) fail('This listing cannot be resubmitted right now.')
    } else fail('Only administrators can publish or unpublish listings.')
  } else if (!['published', 'unpublished', 'rejected', 'pending'].includes(status)) fail('Invalid status.')
  Object.assign(p, { status, updated_at: now(), ...(u.role === 'admin' ? { admin_remarks: remarks || null } : {}) })
  if (u.role === 'admin') notify(d, p.landlord_id, `Listing ${status}`, `${p.name} is now ${status}.${remarks ? ' Remarks: ' + remarks : ''}`, '/landlord/properties')
  save()
}
export async function saveRoom(data) {
  const { d, u } = await ctx('landlord')
  if (!owns(d, u, data.property_id)) fail('Property not found.')
  const rent = Number(data.monthly_rent), capacity = Number(data.capacity)
  if (!data.room_number?.trim()) fail('Room number is required.')
  if (!(rent > 0)) fail('Monthly rent must be greater than zero.')
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 50) fail('Capacity must be a whole number from 1 to 50.')
  if (!['single', 'shared', 'bedspace', 'studio'].includes(data.room_type)) fail('Choose a room type.')
  if (d.rooms.some((r) => r.property_id === data.property_id && r.room_number.toLowerCase() === data.room_number.trim().toLowerCase() && r.id !== data.id)) fail('A room with this number already exists in this property.')
  const fields = { room_number: data.room_number.trim(), room_type: data.room_type, monthly_rent: rent, capacity, description: data.description?.trim() || null, updated_at: now() }
  if (data.id) {
    const r = d.rooms.find((x) => x.id === data.id && x.property_id === data.property_id)
    if (!r) fail('Room not found.')
    if (capacity < r.occupied + r.held) fail(`Capacity cannot be lower than the ${r.occupied + r.held} space(s) currently occupied or held.`)
    Object.assign(r, fields)
  } else {
    d.rooms.push({ id: newId(), property_id: data.property_id, ...fields, occupied: 0, held: 0, under_maintenance: false, is_archived: false, created_at: now() })
  }
  save()
}
export async function setRoomArchived(id, archived) {
  const { d, u } = await ctx('landlord')
  const r = d.rooms.find((x) => x.id === id)
  if (!r || !owns(d, u, r.property_id)) fail('Room not found.')
  if (archived && r.occupied + r.held > 0) fail('This room has occupied or held spaces and cannot be archived.')
  r.is_archived = archived
  save()
}
export async function setRoomMaintenance(id, on) {
  const { d, u } = await ctx('landlord')
  const r = d.rooms.find((x) => x.id === id)
  if (!r || !owns(d, u, r.property_id)) fail('Room not found.')
  Object.assign(r, { under_maintenance: !!on, updated_at: now() })
  save()
}
export async function landlordReservations() {
  const { d, u } = await ctx('landlord')
  return d.reservations.filter((r) => owns(d, u, r.property_id)).sort(newest).map((r) => withRes(d, r))
}
const ownedReservation = (d, u, id) => {
  const r = d.reservations.find((x) => x.id === id)
  if (!r || !owns(d, u, r.property_id)) fail('Reservation not found.')
  return r
}
export async function approveReservation(id, remarks = null) {
  const { d, u } = await ctx('landlord')
  const r = ownedReservation(d, u, id)
  if (r.status !== 'pending') fail('Only pending reservations can be approved.')
  const room = d.rooms.find((x) => x.id === r.room_id)
  if (room.is_archived || availableOf(room) < 1) fail('No available space left in this room (or it is under maintenance).')
  room.held += 1
  const hold_until = addDays(r.move_in_date > today() ? r.move_in_date : today(), HOLD_DAYS)
  Object.assign(r, { status: 'approved', hold_until, landlord_remarks: remarks || null, updated_at: now() })
  notify(d, r.tenant_id, 'Reservation approved', `Your reservation for Room ${room.room_number} was approved. Your space is held until ${fmtDay(hold_until)}.`, '/tenant/reservations')
  save()
}
export async function rejectReservation(id, remarks = null) {
  const { d, u } = await ctx('landlord')
  const r = ownedReservation(d, u, id)
  if (r.status !== 'pending') fail('Only pending reservations can be rejected.')
  Object.assign(r, { status: 'rejected', landlord_remarks: remarks || null, updated_at: now() })
  notify(d, r.tenant_id, 'Reservation rejected', `Your reservation request was not approved.${remarks ? ' Remarks: ' + remarks : ''}`, '/tenant/reservations')
  save()
}
export async function confirmMoveIn(id) {
  const { d, u } = await ctx('landlord')
  const r = ownedReservation(d, u, id)
  if (r.status === 'expired') fail('This reservation has expired and its space was released.')
  if (r.status !== 'approved') fail('Only approved reservations can be moved in.')
  if (d.tenancies.some((t) => t.tenant_id === r.tenant_id && t.status === 'active')) fail('This tenant still has an active tenancy. Their current landlord must complete the move-out first.')
  const room = d.rooms.find((x) => x.id === r.room_id)
  room.held = Math.max(0, room.held - 1) // convert the hold into occupancy — no double counting
  room.occupied += 1
  d.tenancies.push({ id: newId(), tenant_id: r.tenant_id, room_id: r.room_id, property_id: r.property_id, reservation_id: r.id, monthly_rent: room.monthly_rent, start_date: r.move_in_date > today() ? r.move_in_date : today(), end_date: null, status: 'active', created_at: now() })
  Object.assign(r, { status: 'completed', updated_at: now() })
  notify(d, r.tenant_id, 'Welcome to your new room!', `Your move-in to Room ${room.room_number} is confirmed.`, '/tenant/room')
  save()
}
export async function landlordTenancies() {
  const { d, u } = await ctx('landlord')
  return d.tenancies.filter((t) => owns(d, u, t.property_id)).sort(newest).map((t) => withTen(d, t))
}
export async function endTenancy(id) {
  const { d, u } = await ctx('landlord')
  const t = d.tenancies.find((x) => x.id === id)
  if (!t || !owns(d, u, t.property_id)) fail('Tenancy not found.')
  if (t.status !== 'active') fail('This tenancy has already ended.')
  finishTenancy(d, t, today())
  d.move_out_requests.filter((m) => m.tenancy_id === t.id && ['pending', 'approved'].includes(m.status))
    .forEach((m) => Object.assign(m, { status: 'completed', actual_move_out_date: today(), completed_at: now(), updated_at: now() }))
  notify(d, t.tenant_id, 'Tenancy ended', 'Your tenancy has been marked as ended by the landlord. Your rental history and any balance remain on record.', '/tenant/room')
  save()
}
// Mirrors public._finish_tenancy(): ends the tenancy, frees the space, keeps bills/payments.
function finishTenancy(d, t, date) {
  const room = d.rooms.find((x) => x.id === t.room_id)
  room.occupied = Math.max(0, room.occupied - 1)
  Object.assign(t, { status: 'ended', end_date: date })
  d.reservations.filter((r) => r.tenant_id === t.tenant_id && r.status === 'approved').forEach((r) => {
    const p = d.properties.find((x) => x.id === r.property_id)
    const rm = d.rooms.find((x) => x.id === r.room_id)
    notify(d, p.landlord_id, 'Tenant ready to move in', `${firstName(d, t.tenant_id)} can now move in to Room ${rm.room_number} at ${p.name}. Confirm the move-in when they arrive.`, '/landlord/reservations')
  })
}
export async function landlordMoveOuts() {
  const { d, u } = await ctx('landlord')
  return d.move_out_requests.filter((m) => owns(d, u, m.property_id)).sort(newest).map((m) => withMoveOut(d, m))
}
const ownedMoveOut = (d, u, id) => {
  const m = d.move_out_requests.find((x) => x.id === id)
  if (!m || !owns(d, u, m.property_id)) fail('Move-out request not found.')
  return m
}
export async function reviewMoveOut(id, approve, remarks = null) {
  const { d, u } = await ctx('landlord')
  const m = ownedMoveOut(d, u, id)
  if (m.status !== 'pending') fail('Only pending move-out requests can be reviewed.')
  const status = approve ? 'approved' : 'rejected'
  Object.assign(m, { status, reviewed_at: now(), landlord_remarks: remarks?.trim() || null, updated_at: now() })
  notify(d, m.tenant_id, `Move-out ${status}`, (approve ? `Your move-out on ${fmtDay(m.requested_move_out_date)} was approved. Your room stays active until your landlord confirms the actual move-out.` : 'Your move-out request was not approved.') + (remarks?.trim() ? ` Remarks: ${remarks.trim()}` : ''), '/tenant/room')
  save()
}
export async function completeMoveOut(id, actualDate, remarks = null) {
  const { d, u } = await ctx('landlord')
  const m = ownedMoveOut(d, u, id)
  if (m.status !== 'approved') fail('Approve the move-out request before completing it.')
  const t = d.tenancies.find((x) => x.id === m.tenancy_id)
  if (!actualDate || actualDate > today()) fail('The actual move-out date cannot be in the future.')
  if (actualDate < t.start_date) fail('The move-out date cannot be before the move-in date.')
  if (t.status !== 'active') fail('This tenancy has already ended.')
  finishTenancy(d, t, actualDate) // bills, payments and balances are kept as-is
  Object.assign(m, { status: 'completed', actual_move_out_date: actualDate, completed_at: now(), landlord_remarks: remarks?.trim() || m.landlord_remarks, updated_at: now() })
  const bal = d.rental_bills.filter((b) => b.tenancy_id === t.id).reduce((s, b) => s + Number(b.amount) - Number(b.amount_paid), 0)
  const prop = d.properties.find((p) => p.id === t.property_id)
  notify(d, m.tenant_id, 'Move-out completed', `Your move-out from ${prop.name} was recorded on ${fmtDay(actualDate)}.${bal > 0 ? ` An outstanding balance of ₱${bal.toLocaleString()} remains on record.` : ''}`, '/tenant/room')
  save()
}
export async function landlordBills() {
  const { d, u } = await ctx('landlord')
  return d.rental_bills.filter((b) => owns(d, u, b.property_id)).sort((a, b) => b.billing_month.localeCompare(a.billing_month)).map((b) => withBill(d, b))
}
export async function createBill({ tenancy_id, billing_month, amount, due_date, notes }) {
  const { d, u } = await ctx('landlord')
  const t = d.tenancies.find((x) => x.id === tenancy_id)
  if (!t || !owns(d, u, t.property_id)) fail('Tenancy not found.')
  if (t.status !== 'active') fail('Bills can only be created for active tenancies.')
  amount = Number(amount)
  if (!(amount > 0)) fail('Amount must be greater than zero.')
  if (!/^\d{4}-\d{2}$/.test(billing_month || '')) fail('Choose a billing month.')
  if (!due_date) fail('Choose a due date.')
  const month = billing_month + '-01'
  if (d.rental_bills.some((b) => b.tenancy_id === tenancy_id && b.billing_month === month)) fail('A bill for this month already exists for this tenant.')
  d.rental_bills.push({ id: newId(), tenancy_id, tenant_id: t.tenant_id, property_id: t.property_id, billing_month: month, amount, amount_paid: 0, due_date, status: 'unpaid', notes: notes?.trim() || null, created_at: now() })
  notify(d, t.tenant_id, 'New rent bill', `A ₱${amount.toLocaleString()} bill is due on ${due_date}.`, '/tenant/payments')
  save()
}
export async function landlordPayments() {
  const { d, u } = await ctx('landlord')
  return d.payments.filter((p) => owns(d, u, p.property_id)).sort(newest).map((p) => withPay(d, p))
}
const recompute = (d, b) => {
  b.amount_paid = d.payments.filter((p) => p.bill_id === b.id && p.status === 'verified').reduce((s, p) => s + Number(p.amount), 0)
  b.status = billStatusFrom(Number(b.amount), b.amount_paid)
}
export async function verifyPayment(id) {
  const { d, u } = await ctx('landlord')
  const p = d.payments.find((x) => x.id === id)
  if (!p || !owns(d, u, p.property_id)) fail('Payment not found.')
  if (p.status !== 'pending') fail('This payment has already been processed.')
  const b = d.rental_bills.find((x) => x.id === p.bill_id)
  if (Number(p.amount) > Number(b.amount) - Number(b.amount_paid)) fail('Payment exceeds the remaining balance of this bill.')
  Object.assign(p, { status: 'verified', verified_at: now(), recorded_by: u.id })
  recompute(d, b)
  notify(d, p.tenant_id, 'Payment verified', `Your ₱${Number(p.amount).toLocaleString()} payment was verified.`, '/tenant/payments')
  save()
}
export async function rejectPayment(id, remarks) {
  const { d, u } = await ctx('landlord')
  const p = d.payments.find((x) => x.id === id)
  if (!p || !owns(d, u, p.property_id)) fail('Payment not found.')
  if (p.status !== 'pending') fail('This payment has already been processed.')
  Object.assign(p, { status: 'rejected', remarks: remarks || null, recorded_by: u.id })
  notify(d, p.tenant_id, 'Payment rejected', `Your ₱${Number(p.amount).toLocaleString()} payment was rejected.${remarks ? ' Remarks: ' + remarks : ''}`, '/tenant/payments')
  save()
}
export async function recordPayment({ bill_id, amount, method, reference_no }) {
  const { d, u } = await ctx('landlord')
  const b = d.rental_bills.find((x) => x.id === bill_id)
  if (!b || !owns(d, u, b.property_id)) fail('Bill not found.')
  amount = Number(amount)
  if (!(amount > 0)) fail('Enter an amount greater than zero.')
  if (!['cash', 'gcash', 'maya', 'bank_transfer'].includes(method)) fail('Choose a valid payment method.')
  if (amount > Number(b.amount) - Number(b.amount_paid)) fail('Amount exceeds the remaining balance of this bill.')
  d.payments.push({ id: newId(), bill_id, tenant_id: b.tenant_id, property_id: b.property_id, amount, method, reference_no: reference_no?.trim() || null, proof_path: null, status: 'verified', remarks: 'Recorded by landlord', recorded_by: u.id, verified_at: now(), created_at: now() })
  recompute(d, b)
  notify(d, b.tenant_id, 'Payment recorded', `Your landlord recorded a ₱${amount.toLocaleString()} payment.`, '/tenant/payments')
  save()
}
export async function landlordMaintenance() {
  const { d, u } = await ctx('landlord')
  return d.maintenance_requests.filter((m) => owns(d, u, m.property_id)).sort(newest).map((m) => withMaint(d, m))
}
export async function updateMaintenance(id, { status, remarks }) {
  const { d, u } = await ctx('landlord')
  const m = d.maintenance_requests.find((x) => x.id === id)
  if (!m || !owns(d, u, m.property_id)) fail('Request not found.')
  if (!['pending', 'in_progress', 'resolved'].includes(status)) fail('Invalid status.')
  Object.assign(m, { status, landlord_remarks: remarks?.trim() || m.landlord_remarks, updated_at: now() })
  notify(d, m.tenant_id, 'Maintenance update', `Your ${m.category} request is now ${status.replace('_', ' ')}.`, '/tenant/maintenance')
  save()
}

// ================= ADMIN =================
export async function adminStats() {
  const { d } = await ctx('admin')
  const c = (arr, f = () => true) => arr.filter(f).length
  return {
    tenants: c(d.users, (u) => u.role === 'tenant'), landlords: c(d.users, (u) => u.role === 'landlord'),
    properties: c(d.properties), published: c(d.properties, (p) => p.status === 'published'), pending: c(d.properties, (p) => p.status === 'pending'),
    rooms: c(d.rooms, (r) => !r.is_archived), reservations: c(d.reservations), activeTenancies: c(d.tenancies, (t) => t.status === 'active'),
  }
}
export async function adminUsers() {
  const { d } = await ctx('admin')
  return d.users.map(pub).sort(newest)
}
export async function adminUpdateUser(id, { role, status }) {
  const { d, u } = await ctx('admin')
  if (id === u.id) fail('You cannot change your own account here.')
  const t = d.users.find((x) => x.id === id)
  if (!t) fail('User not found.')
  if (role && !['tenant', 'landlord', 'admin'].includes(role)) fail('Invalid role.')
  if (status && !['active', 'suspended'].includes(status)) fail('Invalid status.')
  Object.assign(t, role ? { role } : {}, status ? { status } : {})
  save()
}
export async function adminProperties() {
  const { d } = await ctx('admin')
  return [...d.properties].sort(newest).map((p) => ({ ...fullProperty(d, p), landlord: userLite(d, p.landlord_id) }))
}

// ================= NOTIFICATIONS / FILES =================
export async function myNotifications() {
  const { d, u } = await ctx()
  return d.notifications.filter((n) => n.user_id === u.id).sort(newest).slice(0, 30)
}
export async function markNotificationRead(id) {
  const { d, u } = await ctx()
  const n = d.notifications.find((x) => x.id === id && x.user_id === u.id)
  if (n) { n.is_read = true; save() }
}
export async function markAllNotificationsRead() {
  const { d, u } = await ctx()
  d.notifications.forEach((n) => { if (n.user_id === u.id) n.is_read = true })
  save()
}
export async function fileUrl(_bucket, path) { return path || null }
