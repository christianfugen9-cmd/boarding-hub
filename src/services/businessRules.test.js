import { describe, it, expect, beforeEach } from 'vitest'
import * as api from './demoApi'
import { DEMO_PASSWORD } from './demoData'
import { filterProperties } from './shape'
import { billStatus } from '../lib/format'

const login = (email) => api.signIn({ email, password: DEMO_PASSWORD })
const TENANT = 'tenant@demo.boardinghub.ph'
const TENANT3 = 'tenant3@demo.boardinghub.ph' // Miguel: pending reservation, no room
const LANDLORD = 'landlord@demo.boardinghub.ph'
const LANDLORD2 = 'landlord2@demo.boardinghub.ph'
const ADMIN = 'admin@demo.boardinghub.ph'
const future = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10)
const room = async (propName, num) => {
  const p = (await api.listProperties()).find((x) => x.name === propName)
  return p.rooms.find((r) => r.room_number === num)
}

beforeEach(async () => { await api.resetDemo() })

describe('auth & roles', () => {
  it('registers tenants/landlords and refuses self-assigned admin role', async () => {
    await expect(api.signUp({ full_name: 'X', email: 'x@test.ph', phone: '09170000000', password: 'abc12345', role: 'admin' })).rejects.toThrow(/Invalid account type/)
    await api.signUp({ full_name: 'New Tenant', email: 'new@test.ph', phone: '09170000000', password: 'abc12345', role: 'tenant' })
    expect((await api.getSession()).profile.role).toBe('tenant')
    await expect(api.signUp({ full_name: 'Dup', email: 'NEW@test.ph', phone: '09170000000', password: 'abc12345', role: 'tenant' })).rejects.toThrow(/already exists/)
  })
  it('rejects wrong passwords', async () => {
    await expect(api.signIn({ email: TENANT, password: 'nope' })).rejects.toThrow(/Invalid email or password/)
  })
  it('denies cross-role access', async () => {
    await expect(api.landlordReservations()).rejects.toThrow(/log in/)
    await login(TENANT)
    await expect(api.landlordReservations()).rejects.toThrow(/not allowed/)
    await expect(api.adminUsers()).rejects.toThrow(/not allowed/)
    await login(LANDLORD)
    await expect(api.myBills()).rejects.toThrow(/not allowed/)
    await expect(api.setPropertyStatus((await api.landlordProperties())[0].id, 'published')).rejects.toThrow(/Only administrators/)
  })
  it("prevents a landlord from acting on another landlord's records", async () => {
    await login(LANDLORD)
    const pending = (await api.landlordReservations()).find((r) => r.status === 'pending')
    await login(LANDLORD2)
    expect((await api.landlordReservations()).some((r) => r.id === pending.id)).toBe(false)
    await expect(api.approveReservation(pending.id)).rejects.toThrow(/not found/)
  })
  it('suspended users cannot log in', async () => {
    await login(ADMIN)
    const t = (await api.adminUsers()).find((u) => u.email === TENANT)
    await api.adminUpdateUser(t.id, { status: 'suspended' })
    await expect(login(TENANT)).rejects.toThrow(/suspended/)
  })
})

describe('listing search', () => {
  it('filters by city, budget, room type, availability and amenities', async () => {
    const all = await api.listProperties()
    expect(all).toHaveLength(6)
    expect(filterProperties(all, { city: 'Dapitan City' }).every((p) => p.city === 'Dapitan City')).toBe(true)
    expect(filterProperties(all, { maxBudget: 1600 }).map((p) => p.name)).toEqual(['Lighthouse Bedspace'])
    expect(filterProperties(all, { roomType: 'studio' }).length).toBe(2)
    expect(filterProperties(all, { amenities: ['Parking'] }).map((p) => p.name)).toEqual(['Bayside Studio Suites'])
    expect(filterProperties(all, { q: 'nonexistent place' })).toHaveLength(0)
  })
  it('reports real available capacity (capacity − occupied − held)', async () => {
    expect((await room('Casa Verde Boarding House', '103')).available).toBe(3)
    expect((await room('Sunrise Student Residences', '201')).available).toBe(0) // held by approved reservation
  })
})

describe('reservations & tenancy capacity', () => {
  it('approve holds a space, cancel releases it', async () => {
    await login(LANDLORD)
    const res = (await api.landlordReservations()).find((r) => r.status === 'pending') // Miguel → Room 101 (capacity 1)
    await api.approveReservation(res.id)
    expect((await room('Casa Verde Boarding House', '101')).available).toBe(0)
    await api.cancelReservation(res.id)
    expect((await room('Casa Verde Boarding House', '101')).available).toBe(1)
  })
  it('prevents overbooking when approving beyond capacity', async () => {
    const r101 = await room('Casa Verde Boarding House', '101')
    await api.signUp({ full_name: 'Second', email: 'second@test.ph', phone: '09170000001', password: 'abc12345', role: 'tenant' })
    await api.createReservation({ room_id: r101.id, move_in_date: future(10), contact_phone: '09170000001' })
    await login(LANDLORD)
    const pend = (await api.landlordReservations()).filter((r) => r.status === 'pending' && r.room_id === r101.id)
    expect(pend).toHaveLength(2)
    await api.approveReservation(pend[0].id)
    await expect(api.approveReservation(pend[1].id)).rejects.toThrow(/No available space/)
  })
  it('blocks new requests for full rooms and duplicates', async () => {
    await login(TENANT3)
    const full = await room('Sunrise Student Residences', '201')
    await expect(api.createReservation({ room_id: full.id, move_in_date: future(5), contact_phone: '09211234505' })).rejects.toThrow(/fully booked/)
    const r101 = await room('Casa Verde Boarding House', '101')
    await expect(api.createReservation({ room_id: r101.id, move_in_date: future(5), contact_phone: '09211234505' })).rejects.toThrow(/already have an active request/)
    await expect(api.createReservation({ room_id: r101.id, move_in_date: '2000-01-01', contact_phone: '09211234505' })).rejects.toThrow(/move-in date/)
  })
  it('move-in converts the hold to occupancy without double counting; ending releases it', async () => {
    await login(LANDLORD)
    const approved = (await api.landlordReservations()).find((r) => r.status === 'approved') // Carla → Room 201
    const before = await room('Sunrise Student Residences', '201')
    expect([before.held, before.occupied]).toEqual([1, 0])
    await api.confirmMoveIn(approved.id)
    const after = await room('Sunrise Student Residences', '201')
    expect([after.held, after.occupied, after.available]).toEqual([0, 1, 0])
    await expect(api.confirmMoveIn(approved.id)).rejects.toThrow(/Only approved/)
    const t = (await api.landlordTenancies()).find((x) => x.reservation_id === approved.id)
    await api.endTenancy(t.id)
    expect((await room('Sunrise Student Residences', '201')).available).toBe(1)
  })
  it('refuses to shrink capacity below occupied + held', async () => {
    await login(LANDLORD)
    const r = await room('Sunrise Student Residences', '201')
    await expect(api.saveRoom({ ...r, capacity: 0 })).rejects.toThrow(/Capacity/)
    await expect(api.setRoomArchived(r.id, true)).rejects.toThrow(/cannot be archived/)
  })
})

describe('rent bills & payments', () => {
  it('prevents duplicate monthly bills', async () => {
    await login(LANDLORD)
    const t = (await api.landlordTenancies()).find((x) => x.status === 'active')
    const month = (await api.landlordBills()).find((b) => b.tenancy_id === t.id).billing_month.slice(0, 7)
    await expect(api.createBill({ tenancy_id: t.id, billing_month: month, amount: 2500, due_date: future(3) })).rejects.toThrow(/already exists/)
  })
  it('only verified payments reduce the balance; supports partials; no duplicate verification', async () => {
    await login(TENANT)
    let bill = (await api.myBills())[0] // current month: 2500, 1000 paid, 1500 pending
    expect(bill.amount_paid).toBe(1000)
    await expect(api.submitPayment({ bill_id: bill.id, amount: 100, method: 'gcash', reference_no: 'X' })).rejects.toThrow(/exceeds/)
    await expect(api.submitPayment({ bill_id: bill.id, amount: 0, method: 'gcash', reference_no: 'X' })).rejects.toThrow(/greater than zero/)
    await login(LANDLORD)
    const pending = (await api.landlordPayments()).find((p) => p.status === 'pending')
    await api.verifyPayment(pending.id)
    await expect(api.verifyPayment(pending.id)).rejects.toThrow(/already been processed/)
    await login(TENANT)
    bill = (await api.myBills())[0]
    expect([bill.amount_paid, bill.status]).toEqual([2500, 'paid'])
  })
  it('rejected payments do not change the balance; landlord can record cash', async () => {
    await login(LANDLORD)
    const pending = (await api.landlordPayments()).find((p) => p.status === 'pending')
    await api.rejectPayment(pending.id, 'Reference not found')
    let bill = (await api.landlordBills()).find((b) => b.id === pending.bill_id)
    expect([bill.amount_paid, bill.status]).toEqual([1000, 'partially_paid'])
    await expect(api.recordPayment({ bill_id: bill.id, amount: 1600, method: 'cash' })).rejects.toThrow(/exceeds/)
    await api.recordPayment({ bill_id: bill.id, amount: 500, method: 'cash' })
    bill = (await api.landlordBills()).find((b) => b.id === pending.bill_id)
    expect(bill.amount_paid).toBe(1500)
  })
  it('derives overdue status from the due date', () => {
    expect(billStatus({ status: 'unpaid', due_date: '2000-01-05' })).toBe('overdue')
    expect(billStatus({ status: 'paid', due_date: '2000-01-05' })).toBe('paid')
  })
})

describe('maintenance & notifications', () => {
  it('only active tenants can submit; landlord updates status and tenant is notified', async () => {
    await login(TENANT3)
    await expect(api.createMaintenance({ category: 'water', description: 'No water since morning.' })).rejects.toThrow(/active room/)
    await login(TENANT)
    const m = await api.createMaintenance({ category: 'water', description: 'No water since morning.' })
    await login(LANDLORD)
    await api.updateMaintenance(m.id, { status: 'resolved', remarks: 'Pump fixed' })
    await login(TENANT)
    const mine = (await api.myMaintenance()).find((x) => x.id === m.id)
    expect([mine.status, mine.landlord_remarks]).toEqual(['resolved', 'Pump fixed'])
    expect((await api.myNotifications())[0].title).toBe('Maintenance update')
  })
})

describe('admin listing moderation', () => {
  it('new listings start pending and appear publicly only after approval', async () => {
    await login(LANDLORD)
    const id = await api.saveProperty({ name: 'Test House', address: 'Brgy. Test, Dipolog City', city: 'Dipolog City', amenities: [] })
    await api.saveRoom({ property_id: id, room_number: '1', room_type: 'single', monthly_rent: 2000, capacity: 1 })
    expect((await api.listProperties()).some((p) => p.id === id)).toBe(false)
    await login(ADMIN)
    await api.setPropertyStatus(id, 'published')
    expect((await api.listProperties()).some((p) => p.id === id)).toBe(true)
    await api.setPropertyStatus(id, 'unpublished', 'Inappropriate')
    expect((await api.listProperties()).some((p) => p.id === id)).toBe(false)
  })
})
