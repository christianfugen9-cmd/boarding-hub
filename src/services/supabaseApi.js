// LIVE BACKEND — Supabase Auth, PostgreSQL (RLS + SECURITY DEFINER functions) and Storage.
import { supabase } from '../lib/supabase'
import { enrichProperty } from './shape'
import { compressImage } from '../lib/image'

const FRIENDLY = [
  [/rooms_no_overbooking/, 'Capacity cannot be lower than the spaces currently occupied or held.'],
  [/rooms_capacity_check/, 'Capacity must be a whole number from 1 to 50.'],
  [/rooms_monthly_rent_check/, 'Monthly rent must be greater than zero.'],
  [/rooms_unique_number/, 'A room with this number already exists in this property.'],
  [/rental_bills_one_per_month/, 'A bill for this month already exists for this tenant.'],
  [/reservations_one_active_per_room/, 'You already have an active request for this room.'],
  [/tenancies_one_active_per_tenant/, 'This tenant already has an active tenancy.'],
  [/reservations_one_open_per_tenant/, 'You already have an open reservation. Cancel it or wait until it is completed before reserving another room.'],
  [/move_out_one_open_per_tenancy/, 'You already have an open move-out request.'],
  [/move_out_requests_reason_check/, 'Enter a reason between 3 and 500 characters.'],
  [/profiles_public_phone_check/, 'Enter a valid PH mobile number for your public contact.'],
  [/profiles_public_email_check/, 'Enter a valid public email address.'],
  [/Invalid login credentials/i, 'Invalid email or password.'],
  [/Email not confirmed/i, 'Please verify your email first. Check your inbox for the confirmation link.'],
  [/User already registered/i, 'An account with this email already exists.'],
  [/Failed to fetch|NetworkError/i, 'You appear to be offline. This action requires an internet connection.'],
]
const friendly = (e) => {
  const msg = e?.message || String(e)
  return FRIENDLY.find(([re]) => re.test(msg))?.[1] || msg
}
async function run(q) {
  const { data, error } = await q
  if (error) throw new Error(friendly(error))
  return data
}
const rpc = (fn, args) => run(supabase.rpc(fn, args))
async function uid() {
  const { data } = await supabase.auth.getSession()
  const id = data.session?.user?.id
  if (!id) throw new Error('Please log in to continue.')
  return id
}
async function upload(bucket, folder, file) {
  const blob = await compressImage(file)
  const path = `${folder}/${crypto.randomUUID()}.jpg`
  await run(supabase.storage.from(bucket).upload(path, blob, { contentType: 'image/jpeg', upsert: false }))
  return path
}

// Expires stale reservation holds and sends rent reminders (server-side, idempotent). At most once a minute.
let lastKeep = 0
async function keep() {
  if (Date.now() - lastKeep < 60000) return
  lastKeep = Date.now()
  await supabase.rpc('run_housekeeping').then(() => {}, () => {})
}
export const runHousekeeping = keep
async function contactOf(propertyId) {
  const { data } = await supabase.rpc('property_contact', { p_property_id: propertyId })
  return data?.[0] || null
}

const ROOM = 'id, room_number, room_type, monthly_rent, capacity'
const PROP = 'id, name, city, address, landlord_id'
const person = (fk) => `tenant:profiles!${fk}(id, full_name, email, phone)`
const RES = `*, room:rooms(${ROOM}), property:properties(${PROP}), ${person('reservations_tenant_id_fkey')}`
const TEN = `*, room:rooms(${ROOM}), property:properties(${PROP}), ${person('tenancies_tenant_id_fkey')}`
const BILL = `*, property:properties(${PROP}), ${person('rental_bills_tenant_id_fkey')}, payments(*)`
const PAY = `*, property:properties(${PROP}), ${person('payments_tenant_id_fkey')}, bill:rental_bills(id, billing_month, amount, amount_paid, due_date)`
const MAINT = `*, property:properties(${PROP}), room:rooms(${ROOM}), ${person('maintenance_requests_tenant_id_fkey')}`
const MOVE = `*, property:properties(${PROP}), room:rooms(${ROOM}), ${person('move_out_requests_tenant_id_fkey')}, tenancy:tenancies(id, start_date, end_date, status, monthly_rent)`
const sortPayments = (b) => ({ ...b, payments: [...(b.payments || [])].sort((x, y) => y.created_at.localeCompare(x.created_at)) })

// ================= AUTH =================
async function fetchProfile(id) {
  return run(supabase.from('profiles').select('*').eq('id', id).maybeSingle())
}
export async function getSession() {
  const { data } = await supabase.auth.getSession()
  const user = data.session?.user
  if (!user) return null
  return { user: { id: user.id, email: user.email }, profile: await fetchProfile(user.id) }
}
export function onAuthStateChange(cb) {
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    // Defer Supabase calls out of the auth callback to avoid lock contention.
    setTimeout(async () => {
      if (!session?.user) return cb(null, event)
      try { cb({ user: { id: session.user.id, email: session.user.email }, profile: await fetchProfile(session.user.id) }, event) }
      catch { cb(null, event) }
    }, 0)
  })
  return () => data.subscription.unsubscribe()
}
export async function signIn({ email, password }) {
  const data = await run(supabase.auth.signInWithPassword({ email: email.trim(), password }))
  return fetchProfile(data.user.id)
}
export async function signUp({ full_name, email, phone, password, role }) {
  const data = await run(supabase.auth.signUp({
    email: email.trim(), password,
    options: { data: { full_name: full_name.trim(), phone, role }, emailRedirectTo: `${location.origin}/login` },
  }))
  return { needsVerification: !data.session }
}
export async function signOut() { await supabase.auth.signOut() }
export async function requestPasswordReset(email) {
  await run(supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/reset-password` }))
  return { demo: false }
}
export const canResetPassword = () => true // Supabase validates the recovery session server-side
export async function updatePassword(password) { await run(supabase.auth.updateUser({ password })) }
export async function updateProfile({ full_name, phone, public_phone, public_email }) {
  const fields = { full_name: full_name.trim(), phone }
  if (public_phone !== undefined) Object.assign(fields, { public_phone: public_phone || null, public_email: public_email?.trim() || null })
  await run(supabase.from('profiles').update(fields).eq('id', await uid()))
}

// ================= PUBLIC =================
export async function listProperties() {
  await keep()
  const rows = await run(supabase.from('properties').select('*, property_images(*), rooms(*)').eq('status', 'published'))
  return rows.map((p) => enrichProperty(p))
}
export async function getProperty(id) {
  await keep()
  const [p, landlord_contact] = await Promise.all([
    run(supabase.from('properties').select('*, property_images(*), rooms(*)').eq('id', id).maybeSingle()),
    contactOf(id),
  ])
  return p ? { ...enrichProperty(p), landlord_contact } : null
}

// ================= TENANT =================
export const createReservation = ({ room_id, move_in_date, contact_phone, message }) =>
  rpc('create_reservation', { p_room_id: room_id, p_move_in: move_in_date, p_phone: contact_phone, p_message: message || null })
export async function myReservations() {
  await keep()
  return run(supabase.from('reservations').select(RES).eq('tenant_id', await uid()).order('created_at', { ascending: false }))
}
export const cancelReservation = (id) => rpc('cancel_reservation', { p_id: id })
export async function myTenancy() {
  const t = await run(supabase.from('tenancies').select(TEN).eq('tenant_id', await uid()).eq('status', 'active').maybeSingle())
  return t ? { ...t, landlord_contact: await contactOf(t.property_id) } : null
}
export async function myTenancies() {
  return run(supabase.from('tenancies').select(TEN).eq('tenant_id', await uid()).order('start_date', { ascending: false }))
}
export async function myMoveOuts() {
  return run(supabase.from('move_out_requests').select(MOVE).eq('tenant_id', await uid()).order('created_at', { ascending: false }))
}
export const requestMoveOut = ({ requested_move_out_date, reason, remarks }) =>
  rpc('request_move_out', { p_date: requested_move_out_date, p_reason: reason, p_remarks: remarks || null })
export const cancelMoveOut = (id) => rpc('cancel_move_out', { p_id: id })
export async function myBills() {
  const rows = await run(supabase.from('rental_bills').select(BILL).eq('tenant_id', await uid()).order('billing_month', { ascending: false }))
  return rows.map(sortPayments)
}
export async function submitPayment({ bill_id, amount, method, reference_no, file }) {
  const path = file ? await upload('payment-proofs', await uid(), file) : null
  return rpc('submit_payment', { p_bill_id: bill_id, p_amount: Number(amount), p_method: method, p_reference: reference_no || null, p_proof_path: path })
}
export async function myMaintenance() {
  return run(supabase.from('maintenance_requests').select(MAINT).eq('tenant_id', await uid()).order('created_at', { ascending: false }))
}
export async function createMaintenance({ category, description, file }) {
  const path = file ? await upload('maintenance-photos', await uid(), file) : null
  return rpc('create_maintenance', { p_category: category, p_description: description, p_photo_path: path })
}

// ================= LANDLORD =================
export async function landlordProperties() {
  const rows = await run(supabase.from('properties').select('*, property_images(*), rooms(*)').eq('landlord_id', await uid()).order('created_at', { ascending: false }))
  return rows.map((p) => enrichProperty(p, { includeArchived: true }))
}
const PROPERTY_FIELDS = ['name', 'address', 'city', 'description', 'amenities', 'house_rules'] // contact comes from the landlord profile
export async function saveProperty(data, { newFiles = [], removeImageIds = [] } = {}) {
  const me = await uid()
  const fields = Object.fromEntries(PROPERTY_FIELDS.map((k) => [k, data[k]]))
  let id = data.id
  if (id) await run(supabase.from('properties').update(fields).eq('id', id))
  else id = (await run(supabase.from('properties').insert({ ...fields, landlord_id: me }).select('id').single())).id
  if (removeImageIds.length) {
    const removed = await run(supabase.from('property_images').delete().in('id', removeImageIds).eq('property_id', id).select('storage_path'))
    const paths = removed.map((r) => r.storage_path).filter(Boolean)
    if (paths.length) await supabase.storage.from('property-images').remove(paths)
  }
  const { count } = await supabase.from('property_images').select('id', { count: 'exact', head: true }).eq('property_id', id)
  let order = count || 0
  for (const f of newFiles) {
    const path = await upload('property-images', `${me}/${id}`, f)
    const url = supabase.storage.from('property-images').getPublicUrl(path).data.publicUrl
    await run(supabase.from('property_images').insert({ property_id: id, url, storage_path: path, sort_order: order++ }))
  }
  return id
}
export const setPropertyStatus = (id, status, remarks = null) => rpc('set_property_status', { p_id: id, p_status: status, p_remarks: remarks })
export async function saveRoom(data) {
  const fields = { room_number: data.room_number.trim(), room_type: data.room_type, monthly_rent: Number(data.monthly_rent), capacity: Number(data.capacity), description: data.description?.trim() || null }
  if (data.id) await run(supabase.from('rooms').update(fields).eq('id', data.id))
  else await run(supabase.from('rooms').insert({ ...fields, property_id: data.property_id }))
}
export const setRoomArchived = (id, archived) => rpc('set_room_archived', { p_id: id, p_archived: archived })
export async function setRoomMaintenance(id, on) {
  await run(supabase.from('rooms').update({ under_maintenance: !!on }).eq('id', id))
}
export async function landlordReservations() {
  await keep()
  return run(supabase.from('reservations').select(RES).order('created_at', { ascending: false }))
}
export const approveReservation = (id, remarks = null) => rpc('approve_reservation', { p_id: id, p_remarks: remarks })
export const rejectReservation = (id, remarks = null) => rpc('reject_reservation', { p_id: id, p_remarks: remarks })
export const confirmMoveIn = (id) => rpc('confirm_move_in', { p_id: id })
export async function landlordTenancies() {
  return run(supabase.from('tenancies').select(TEN).order('created_at', { ascending: false }))
}
export const endTenancy = (id) => rpc('end_tenancy', { p_id: id })
export async function landlordMoveOuts() {
  return run(supabase.from('move_out_requests').select(MOVE).order('created_at', { ascending: false }))
}
export const reviewMoveOut = (id, approve, remarks = null) => rpc('review_move_out', { p_id: id, p_approve: approve, p_remarks: remarks || null })
export const completeMoveOut = (id, actualDate, remarks = null) => rpc('complete_move_out', { p_id: id, p_actual: actualDate, p_remarks: remarks || null })
export async function landlordBills() {
  const rows = await run(supabase.from('rental_bills').select(BILL).order('billing_month', { ascending: false }))
  return rows.map(sortPayments)
}
export const createBill = ({ tenancy_id, billing_month, amount, due_date, notes }) =>
  rpc('create_bill', { p_tenancy_id: tenancy_id, p_month: `${billing_month}-01`, p_amount: Number(amount), p_due: due_date, p_notes: notes || null })
export async function landlordPayments() {
  return run(supabase.from('payments').select(PAY).order('created_at', { ascending: false }))
}
export const verifyPayment = (id) => rpc('verify_payment', { p_id: id })
export const rejectPayment = (id, remarks) => rpc('reject_payment', { p_id: id, p_remarks: remarks || null })
export const recordPayment = ({ bill_id, amount, method, reference_no }) =>
  rpc('record_payment', { p_bill_id: bill_id, p_amount: Number(amount), p_method: method, p_reference: reference_no || null })
export async function landlordMaintenance() {
  return run(supabase.from('maintenance_requests').select(MAINT).order('created_at', { ascending: false }))
}
export const updateMaintenance = (id, { status, remarks }) => rpc('update_maintenance', { p_id: id, p_status: status, p_remarks: remarks || null })

// ================= ADMIN =================
export const adminStats = () => rpc('admin_stats')
export async function adminUsers() {
  return run(supabase.from('profiles').select('*').order('created_at', { ascending: false }))
}
export const adminUpdateUser = (id, { role, status }) => rpc('admin_update_user', { p_id: id, p_role: role || null, p_status: status || null })
export async function adminProperties() {
  const rows = await run(supabase.from('properties').select('*, property_images(*), rooms(*), landlord:profiles!properties_landlord_id_fkey(id, full_name, email, phone)').order('created_at', { ascending: false }))
  return rows.map((p) => enrichProperty(p))
}

// ================= NOTIFICATIONS / FILES =================
export async function myNotifications() {
  await keep()
  return run(supabase.from('notifications').select('*').eq('user_id', await uid()).order('created_at', { ascending: false }).limit(30))
}
export async function markNotificationRead(id) {
  await run(supabase.from('notifications').update({ is_read: true }).eq('id', id))
}
export async function markAllNotificationsRead() {
  await run(supabase.from('notifications').update({ is_read: true }).eq('user_id', await uid()).eq('is_read', false))
}
export async function fileUrl(bucket, path) {
  if (!path) return null
  if (/^(https?:|data:)/.test(path)) return path
  if (bucket === 'property-images') return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
  const { data } = await supabase.storage.from(bucket).createSignedUrl(path, 600)
  return data?.signedUrl || null
}
export async function resetDemo() { /* demo-only */ }
