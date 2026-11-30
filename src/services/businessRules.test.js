import { describe, it, expect, beforeEach } from 'vitest'
import * as api from './demoApi'
import { DEMO_PASSWORD, DEMO_ACCOUNTS as A, OLD_DEMO_EMAILS } from './demoData'
import { filterProperties } from './shape'
import { billStatus, todayManila } from '../lib/format'

const login = (email) => api.signIn({ email, password: DEMO_PASSWORD })
const day = (n) => { const d = new Date(todayManila() + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
const DAP = 'Dapitan City Boarding House'
const DIP = 'Dipolog City Boarding House'
const prop = async (name) => (await api.listProperties()).find((x) => x.name === name)
const room = async (name, num) => (await prop(name)).rooms.find((r) => r.room_number === num)
const reserve = async (name, num, offset = 3) => api.createReservation({ room_id: (await room(name, num)).id, move_in_date: day(offset), contact_phone: '09170003003' })

beforeEach(async () => { await api.resetDemo() })

describe('demo accounts & ownership', () => {
  it('all four demo accounts and the admin log in with the shared password', async () => {
    for (const [email, role] of [[A.tenant1, 'tenant'], [A.tenant2, 'tenant'], [A.dapitanLandlord, 'landlord'], [A.dipologLandlord, 'landlord'], [A.admin, 'admin']]) {
      expect((await login(email)).role).toBe(role)
    }
  })
  it('old demo accounts are gone and only 4 demo users + admin exist', async () => {
    for (const email of OLD_DEMO_EMAILS) await expect(login(email)).rejects.toThrow(/Invalid email or password/)
    await login(A.admin)
    expect((await api.adminUsers()).map((u) => u.email).sort()).toEqual(Object.values(A).sort())
  })
  it('public registration still works and refuses self-assigned admin', async () => {
    await expect(api.signUp({ full_name: 'X', email: 'x@test.ph', phone: '09170000000', password: 'abc12345', role: 'admin' })).rejects.toThrow(/Invalid account type/)
    await api.signUp({ full_name: 'New Tenant', email: 'new@test.ph', phone: '09170000000', password: 'abc12345', role: 'tenant' })
    expect((await api.getSession()).profile.role).toBe('tenant')
  })
  it('each landlord manages only their own property', async () => {
    await login(A.dapitanLandlord)
    expect((await api.landlordProperties()).map((p) => p.name)).toEqual([DAP])
    const dip = await prop(DIP)
    await expect(api.saveRoom({ property_id: dip.id, room_number: 'X', room_type: 'single', monthly_rent: 1, capacity: 1 })).rejects.toThrow(/not found/)
    await expect(api.saveProperty({ id: dip.id, name: 'Hacked', address: 'Somewhere far', amenities: [] })).rejects.toThrow(/not found/)
    expect((await api.landlordTenancies()).every((t) => t.property_id !== dip.id)).toBe(true)
    await login(A.dipologLandlord)
    expect((await api.landlordProperties()).map((p) => p.name)).toEqual([DIP])
  })
  it('denies cross-role access', async () => {
    await login(A.tenant1)
    await expect(api.landlordReservations()).rejects.toThrow(/not allowed/)
    await expect(api.adminUsers()).rejects.toThrow(/not allowed/)
    await login(A.dapitanLandlord)
    await expect(api.myBills()).rejects.toThrow(/not allowed/)
  })
})

describe('landlord contact', () => {
  it("shows the owner's profile contact, not a hardcoded one", async () => {
    expect((await api.getProperty((await prop(DAP)).id)).landlord_contact).toMatchObject({ full_name: 'Dapitan Landlord', email: A.dapitanLandlord, phone: '09170001001' })
    expect((await api.getProperty((await prop(DIP)).id)).landlord_contact).toMatchObject({ full_name: 'Dipolog Landlord', email: A.dipologLandlord, phone: '09170002002' })
  })
  it('updating the landlord profile updates the listing contact', async () => {
    await login(A.dipologLandlord)
    await api.updateProfile({ full_name: 'Dipolog Landlord', phone: '09170002002', public_phone: '09175550000', public_email: 'office@demo.com' })
    expect((await api.getProperty((await prop(DIP)).id)).landlord_contact).toMatchObject({ phone: '09175550000', email: 'office@demo.com' })
    expect((await api.getProperty((await prop(DAP)).id)).landlord_contact.email).toBe(A.dapitanLandlord)
  })
})

describe('reservations while renting (transfers)', () => {
  it('Tenant 1 can reserve in Dipolog while renting in Dapitan, only for a future date', async () => {
    await login(A.tenant1)
    await expect(reserve(DIP, '202', 0)).rejects.toThrow(/future move-in date/)
    await expect(reserve(DAP, '101')).rejects.toThrow(/already live in this room/)
    await reserve(DIP, '202')
    await expect(reserve(DIP, '203')).rejects.toThrow(/already have an open reservation/)
    expect((await api.myTenancy()).property.name).toBe(DAP)
  })
  it('cancelling or rejecting a future reservation leaves the current tenancy untouched', async () => {
    await login(A.tenant2)
    const r = await reserve(DAP, '102')
    await api.cancelReservation(r.id)
    const r2 = await reserve(DAP, '102')
    await login(A.dapitanLandlord)
    await api.rejectReservation(r2.id, 'Not available')
    await login(A.tenant2)
    expect((await api.myTenancy()).property.name).toBe(DIP)
  })
  it('prevents overbooking when approving beyond capacity', async () => {
    await api.signUp({ full_name: 'X1', email: 'x1@test.ph', phone: '09170000011', password: 'abc12345', role: 'tenant' })
    await reserve(DIP, '201', 5).catch(() => {}) // 201 is full (Tenant 2)
    const r1 = await reserve(DAP, '102')
    await login(A.tenant2)
    const r2 = await reserve(DAP, '102')
    await api.signUp({ full_name: 'X2', email: 'x2@test.ph', phone: '09170000012', password: 'abc12345', role: 'tenant' })
    const r3 = await reserve(DAP, '102')
    await login(A.dapitanLandlord)
    await api.approveReservation(r1.id)
    await api.approveReservation(r2.id)
    await expect(api.approveReservation(r3.id)).rejects.toThrow(/No available space/)
    expect((await room(DAP, '102')).available).toBe(0)
  })
  it('rooms under maintenance accept no new reservations', async () => {
    await login(A.dapitanLandlord)
    await api.setRoomMaintenance((await room(DAP, '103')).id, true)
    expect((await room(DAP, '103')).available).toBe(0)
    await login(A.tenant2)
    await expect(reserve(DAP, '103')).rejects.toThrow(/under maintenance/)
  })
})

describe('full transfer workflow', () => {
  it('Tenant 1 moves Dapitan → Dipolog with history and balance preserved', async () => {
    await login(A.tenant1)
    const res = await reserve(DIP, '202')
    await login(A.dipologLandlord)
    await api.approveReservation(res.id)
    expect((await room(DIP, '202')).held).toBe(1)
    await expect(api.confirmMoveIn(res.id)).rejects.toThrow(/still has an active tenancy/)

    await login(A.tenant1)
    await expect(api.requestMoveOut({ requested_move_out_date: day(2), reason: '' })).rejects.toThrow(/reason/)
    await api.requestMoveOut({ requested_move_out_date: day(2), reason: 'Transferring to Dipolog' })
    await expect(api.requestMoveOut({ requested_move_out_date: day(3), reason: 'Again' })).rejects.toThrow(/already have an open/)
    const balance = (await api.myBills()).reduce((s, b) => s + (b.amount - b.amount_paid), 0)
    expect(balance).toBeGreaterThan(0)

    await login(A.dipologLandlord)
    expect(await api.landlordMoveOuts()).toHaveLength(0) // other landlord can't see it
    await login(A.dapitanLandlord)
    const [mo] = await api.landlordMoveOuts()
    await expect(api.completeMoveOut(mo.id, todayManila())).rejects.toThrow(/Approve/)
    await api.reviewMoveOut(mo.id, true, 'OK')
    expect((await api.landlordTenancies()).find((t) => t.id === mo.tenancy_id).status).toBe('active')
    await expect(api.completeMoveOut(mo.id, day(1))).rejects.toThrow(/future/)
    await api.completeMoveOut(mo.id, todayManila(), 'Keys returned')
    expect((await room(DAP, '101')).occupied).toBe(0)
    expect((await api.landlordBills()).filter((b) => b.tenant_id === mo.tenant_id)).toHaveLength(3) // old landlord keeps records

    await login(A.dipologLandlord)
    await api.confirmMoveIn(res.id)
    const r202 = await room(DIP, '202')
    expect([r202.held, r202.occupied]).toEqual([0, 1])

    await login(A.tenant1)
    expect((await api.myTenancy()).property.name).toBe(DIP)
    const history = await api.myTenancies()
    expect(history.map((t) => t.status).sort()).toEqual(['active', 'ended'])
    expect((await api.myBills()).reduce((s, b) => s + (b.amount - b.amount_paid), 0)).toBe(balance) // not erased
    const titles = (await api.myNotifications()).map((n) => n.title)
    expect(titles).toEqual(expect.arrayContaining(['Reservation approved', 'Move-out approved', 'Move-out completed', 'Welcome to your new room!']))

    await login(A.dapitanLandlord)
    expect((await api.landlordTenancies()).some((t) => t.property_id === (r202.property_id))).toBe(false) // can't see new tenancy
  })
  it('Tenant 2 moves Dipolog → Dapitan (reverse); move-out can be cancelled or rejected', async () => {
    await login(A.tenant2)
    const res = await reserve(DAP, '104')
    let m = await api.requestMoveOut({ requested_move_out_date: day(1), reason: 'Cheaper rent' })
    await api.cancelMoveOut(m.id)
    m = await api.requestMoveOut({ requested_move_out_date: day(1), reason: 'Cheaper rent' })
    await login(A.dipologLandlord)
    await api.reviewMoveOut(m.id, false, 'Need 30 days notice')
    await login(A.tenant2)
    expect((await api.myTenancy()).property.name).toBe(DIP)
    m = await api.requestMoveOut({ requested_move_out_date: day(1), reason: 'Cheaper rent' })
    await login(A.dapitanLandlord)
    await api.approveReservation(res.id)
    await login(A.dipologLandlord)
    await api.reviewMoveOut(m.id, true)
    await api.completeMoveOut(m.id, todayManila())
    await login(A.dapitanLandlord)
    await api.confirmMoveIn(res.id)
    await login(A.tenant2)
    expect((await api.myTenancy()).property.name).toBe(DAP)
    expect((await room(DIP, '201')).available).toBe(1)
  })
  it('landlord ending a tenancy directly also closes the open move-out request', async () => {
    await login(A.tenant2)
    await api.requestMoveOut({ requested_move_out_date: day(10), reason: 'Graduating' })
    await login(A.dipologLandlord)
    const t = (await api.landlordTenancies()).find((x) => x.status === 'active')
    await api.endTenancy(t.id)
    expect((await api.landlordMoveOuts())[0].status).toBe('completed')
  })
})

describe('bills & payments', () => {
  it('only verified payments reduce the balance; no duplicate verification', async () => {
    await login(A.tenant1)
    let bill = (await api.myBills())[0] // current month: 3000, 1000 verified, 1000 pending
    expect(bill.amount_paid).toBe(1000)
    await expect(api.submitPayment({ bill_id: bill.id, amount: 1500, method: 'gcash', reference_no: 'X' })).rejects.toThrow(/exceeds/)
    await login(A.dapitanLandlord)
    const pending = (await api.landlordPayments()).find((p) => p.status === 'pending')
    await api.verifyPayment(pending.id)
    await expect(api.verifyPayment(pending.id)).rejects.toThrow(/already been processed/)
    await login(A.tenant1)
    bill = (await api.myBills())[0]
    expect([bill.amount_paid, bill.status]).toEqual([2000, 'partially_paid'])
  })
  it('prevents duplicate monthly bills and derives overdue', async () => {
    await login(A.dipologLandlord)
    const t = (await api.landlordTenancies()).find((x) => x.status === 'active')
    const month = (await api.landlordBills()).find((b) => b.tenancy_id === t.id).billing_month.slice(0, 7)
    await expect(api.createBill({ tenancy_id: t.id, billing_month: month, amount: 3500, due_date: day(3) })).rejects.toThrow(/already exists/)
    expect(billStatus({ status: 'unpaid', due_date: '2000-01-05' })).toBe('overdue')
  })
})

describe('search, maintenance, moderation', () => {
  it('filters listings and reports availability', async () => {
    const all = await api.listProperties()
    expect(all).toHaveLength(2)
    expect(filterProperties(all, { city: 'Dapitan City' }).map((p) => p.name)).toEqual([DAP])
    expect(filterProperties(all, { maxBudget: 1600 }).map((p) => p.name)).toEqual([DAP])
    expect((await room(DAP, '101')).available).toBe(0)
    expect((await room(DAP, '103')).available).toBe(4)
  })
  it('maintenance updates notify the tenant', async () => {
    await login(A.tenant2)
    const m = await api.createMaintenance({ category: 'water', description: 'No water since morning.' })
    await login(A.dipologLandlord)
    await api.updateMaintenance(m.id, { status: 'resolved', remarks: 'Pump fixed' })
    await login(A.tenant2)
    expect((await api.myNotifications())[0].title).toBe('Maintenance update')
  })
  it('new listings appear publicly only after admin approval', async () => {
    await login(A.dapitanLandlord)
    const id = await api.saveProperty({ name: 'Test House', address: 'Brgy. Test, Dapitan City', city: 'Dapitan City', amenities: [] })
    expect((await api.listProperties()).some((p) => p.id === id)).toBe(false)
    await login(A.admin)
    await api.setPropertyStatus(id, 'published')
    expect((await api.listProperties()).some((p) => p.id === id)).toBe(true)
  })
})
