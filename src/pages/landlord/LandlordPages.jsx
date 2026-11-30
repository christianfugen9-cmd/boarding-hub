import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Building2, DoorOpen, Users, BedDouble, Wallet, CalendarCheck, Plus, Pencil, Archive, RotateCcw, Eye, Check, X, KeyRound, ReceiptText, Wrench, Trash2, Send, Banknote, Hourglass, CircleAlert, LogOut, Info } from 'lucide-react'
import { api } from '../../services/api'
import { useAsync, useAction } from '../../hooks/useAsync'
import { useAuth } from '../../context/AuthContext'
import { useUI } from '../../context/UIContext'
import { PageHeader, StatCard, EmptyState, StatusBadge, Modal, Field, Spinner, Tabs, Img, Badge } from '../../components/ui'
import { Loaded, FileInput, PrivateImageButton } from '../../components/shared'
import { IncomeChart } from '../../components/IncomeChart'
import { billBalance, billStatus, formatDate, formatMonth, formatPeso, formatDateTime, todayManila, TZ } from '../../lib/format'
import { AMENITIES, CITIES, MAINTENANCE_CATEGORIES, PAYMENT_METHODS, ROOM_TYPES } from '../../lib/constants'

const monthKey = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit' }).format(new Date(d)).slice(0, 7)
const Btn = ({ busy, children, className = 'btn btn-secondary btn-sm', ...p }) => <button className={className} disabled={busy} {...p}>{busy && <Spinner className="size-4" />}{children}</button>
const DemoNote = () => { const { profile } = useAuth(); return profile.is_demo ? <p className="mb-4 rounded-xl bg-amber-50 px-4 py-2.5 text-xs text-amber-800">Figures shown are fictional demonstration data.</p> : null }

// ============================== OVERVIEW ==============================
export function LandlordOverview() {
  const q = useAsync(async () => {
    const [properties, tenancies, payments, reservations, bills, moveOuts] = await Promise.all([api.landlordProperties(), api.landlordTenancies(), api.landlordPayments(), api.landlordReservations(), api.landlordBills(), api.landlordMoveOuts()])
    return { properties, tenancies, payments, reservations, bills, moveOuts }
  }, [])
  return (
    <>
      <PageHeader title="Overview" subtitle="Your boarding business at a glance." actions={<Link to="/landlord/properties" className="btn btn-primary"><Plus className="size-4" /> Add property</Link>} />
      <DemoNote />
      <Loaded query={q}>{({ properties, tenancies, payments, reservations, bills, moveOuts }) => {
        const live = properties.filter((p) => p.status !== 'archived')
        const rooms = live.flatMap((p) => p.rooms.filter((r) => !r.is_archived))
        const capacity = rooms.reduce((s, r) => s + r.capacity, 0)
        const occupied = rooms.reduce((s, r) => s + r.occupied, 0)
        const available = rooms.reduce((s, r) => s + r.available, 0)
        const reserved = rooms.reduce((s, r) => s + r.held, 0)
        const maint = rooms.filter((r) => r.under_maintenance).length
        const outstanding = bills.reduce((s, b) => s + billBalance(b), 0)
        const pendingMoves = moveOuts.filter((m) => ['pending', 'approved'].includes(m.status)).length
        const verified = payments.filter((p) => p.status === 'verified')
        const thisMonth = monthKey(new Date())
        const collected = verified.filter((p) => monthKey(p.verified_at || p.created_at) === thisMonth).reduce((s, p) => s + Number(p.amount), 0)
        const pendingRes = reservations.filter((r) => r.status === 'pending').length
        const chart = Array.from({ length: 6 }, (_, i) => {
          const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (5 - i))
          const k = monthKey(d)
          return { label: formatDate(d, { month: 'short' }), full: formatMonth(d), value: verified.filter((p) => monthKey(p.verified_at || p.created_at) === k).reduce((s, p) => s + Number(p.amount), 0) }
        })
        if (properties.length === 0) return <EmptyState icon={Building2} title="Add your first property" message="List your boarding house, add rooms, and start receiving reservation requests." action={<Link to="/landlord/properties" className="btn btn-primary">Add property</Link>} />
        return (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              <StatCard icon={BedDouble} tone="sky" label="Available spaces" value={available} hint={`of ${capacity} total · ${rooms.length} rooms${maint ? ` · ${maint} under maintenance` : ''}`} />
              <StatCard icon={KeyRound} tone="slate" label="Occupied spaces" value={occupied} />
              <StatCard icon={Hourglass} tone="slate" label="Reserved (held)" value={reserved} hint="Approved, awaiting move-in" />
              <StatCard icon={Users} label="Active tenants" value={tenancies.filter((t) => t.status === 'active').length} hint={`${live.length} propert${live.length === 1 ? 'y' : 'ies'}`} />
              <StatCard icon={CalendarCheck} tone={pendingRes ? 'amber' : 'slate'} label="Pending reservations" value={pendingRes} hint={pendingRes ? <Link to="/landlord/reservations" className="font-semibold text-brand-700">Review now →</Link> : 'All caught up'} />
              <StatCard icon={LogOut} tone={pendingMoves ? 'amber' : 'slate'} label="Open move-out requests" value={pendingMoves} hint={pendingMoves ? <Link to="/landlord/move-outs" className="font-semibold text-brand-700">Review now →</Link> : 'None'} />
              <StatCard icon={Wallet} label="Verified this month" value={formatPeso(collected)} hint={formatMonth(new Date())} />
              <StatCard icon={CircleAlert} tone={outstanding ? 'amber' : 'brand'} label="Outstanding balances" value={formatPeso(outstanding)} hint="All bills, incl. former tenants" />
            </div>
            <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
              <section className="card p-5">
                <h2 className="font-bold">Monthly verified collections</h2>
                <p className="mb-2 text-xs text-slate-500">Last 6 months · verified payments only</p>
                <IncomeChart data={chart} />
              </section>
              <section className="card p-5">
                <h2 className="mb-4 font-bold">Room occupancy</h2>
                {live.length === 0 ? <p className="text-sm text-slate-500">No active properties.</p> : (
                  <ul className="space-y-4">{live.map((p) => {
                    const pct = p.total_capacity ? Math.round(((p.total_capacity - p.available_spaces) / p.total_capacity) * 100) : 0
                    return (
                      <li key={p.id}>
                        <div className="flex justify-between gap-3 text-sm"><span className="truncate font-medium">{p.name}</span><span className="shrink-0 text-slate-500">{p.occupied_spaces} occupied · {p.total_capacity - p.available_spaces - p.occupied_spaces} held · {p.total_capacity}</span></div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${pct}% of spaces taken`}><div className="h-full rounded-full bg-brand-700" style={{ width: `${pct}%` }} /></div>
                      </li>)
                  })}</ul>
                )}
              </section>
            </div>
          </div>
        )
      }}</Loaded>
    </>
  )
}

// ============================== PROPERTIES ==============================
const EMPTY_PROPERTY = { name: '', address: '', city: CITIES[0], description: '', amenities: [], house_rules: '' }

function PropertyForm({ initial, onDone }) {
  const { profile } = useAuth()
  const { toast } = useUI()
  const { busy, run } = useAction(toast)
  const [f, setF] = useState(initial ? { ...EMPTY_PROPERTY, ...initial } : { ...EMPTY_PROPERTY })
  const [newFiles, setNewFiles] = useState([])
  const [removed, setRemoved] = useState([])
  const [errors, setErrors] = useState({})
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const images = (initial?.images || []).filter((i) => !removed.includes(i.id))
  const submit = async (e) => {
    e.preventDefault()
    const x = {}
    if (f.name.trim().length < 2) x.name = 'Enter the property name.'
    if (f.address.trim().length < 5) x.address = 'Enter the full address.'
    setErrors(x)
    if (Object.keys(x).length) return
    const data = { ...f, id: initial?.id }
    const ok = await run('save', () => api.saveProperty(data, { newFiles, removeImageIds: removed }), initial ? 'Property updated.' : 'Property submitted for admin review.')
    if (ok) onDone()
  }
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Property name" htmlFor="pf-name" error={errors.name}><input id="pf-name" className="input" maxLength={120} value={f.name} onChange={set('name')} /></Field>
      <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
        <Field label="Public address" htmlFor="pf-addr" error={errors.address}><input id="pf-addr" className="input" placeholder="Purok, Barangay, City, Province" value={f.address} onChange={set('address')} /></Field>
        <Field label="City" htmlFor="pf-city"><select id="pf-city" className="input" value={f.city} onChange={set('city')}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
      </div>
      <Field label="Description" htmlFor="pf-desc"><textarea id="pf-desc" className="input min-h-24" maxLength={3000} value={f.description} onChange={set('description')} /></Field>
      <p className="flex gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600"><Info className="size-4 shrink-0 text-brand-700" />
        <span>Tenants see your public contact ({profile.public_phone || 'no phone'} · {profile.public_email || 'no email'}) on this listing. Change it in <Link to="/landlord/settings" className="font-semibold text-brand-700">Settings</Link>.</span>
      </p>
      <fieldset>
        <legend className="label">Amenities</legend>
        <div className="flex flex-wrap gap-2">{AMENITIES.map((a) => {
          const on = f.amenities.includes(a)
          return <button type="button" key={a} aria-pressed={on} onClick={() => setF({ ...f, amenities: on ? f.amenities.filter((x) => x !== a) : [...f.amenities, a] })} className={`min-h-9 rounded-full border px-3 text-xs font-medium ${on ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-300 text-slate-600'}`}>{a}</button>
        })}</div>
      </fieldset>
      <Field label="House rules" htmlFor="pf-rules" hint="One rule per line."><textarea id="pf-rules" className="input min-h-24" maxLength={3000} value={f.house_rules || ''} onChange={set('house_rules')} /></Field>
      <div>
        <p className="label">Photos</p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {images.map((im) => (
            <div key={im.id} className="relative"><Img src={im.url} alt="" className="aspect-square w-full rounded-xl" />
              <button type="button" onClick={() => setRemoved([...removed, im.id])} className="absolute top-1 right-1 grid size-8 place-items-center rounded-lg bg-white/90 text-red-600 shadow" aria-label="Remove photo"><Trash2 className="size-4" /></button></div>
          ))}
          {newFiles.map((file, i) => (
            <div key={i} className="relative grid aspect-square place-items-center rounded-xl bg-brand-50 p-2 text-center text-xs text-brand-900"><span className="line-clamp-3 break-all">{file.name}</span>
              <button type="button" onClick={() => setNewFiles(newFiles.filter((_, j) => j !== i))} className="absolute top-1 right-1 grid size-8 place-items-center rounded-lg bg-white text-red-600 shadow" aria-label="Remove photo"><X className="size-4" /></button></div>
          ))}
        </div>
        {images.length + newFiles.length < 8 && <div className="mt-2"><FileInput id="pf-file" file={null} onChange={(file) => file && setNewFiles([...newFiles, file])} label="Add a photo" /></div>}
      </div>
      {!initial && <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">New listings are reviewed by an administrator before they appear publicly.</p>}
      <button className="btn btn-primary w-full" disabled={busy === 'save'}>{busy === 'save' && <Spinner className="size-4 !text-white" />}{initial ? 'Save changes' : 'Submit property'}</button>
    </form>
  )
}

export function LandlordProperties() {
  const q = useAsync(() => api.landlordProperties(), [])
  const { confirm, toast } = useUI()
  const { busy, run } = useAction(toast)
  const [editing, setEditing] = useState(null) // null | 'new' | property
  const status = async (p, s) => {
    const archive = s === 'archived'
    const { ok } = await confirm({ title: archive ? 'Archive property?' : 'Resubmit for review?', message: archive ? `${p.name} will be hidden from search. You can resubmit it later.` : `${p.name} will be sent to an administrator for approval.`, confirmText: archive ? 'Archive' : 'Resubmit', tone: archive ? 'danger' : 'primary' })
    if (ok && (await run(p.id, () => api.setPropertyStatus(p.id, s), archive ? 'Property archived.' : 'Submitted for review.'))) q.reload({ silent: true })
  }
  return (
    <>
      <PageHeader title="My Properties" subtitle="Create, edit and archive your listings." actions={<button className="btn btn-primary" onClick={() => setEditing('new')}><Plus className="size-4" /> Add property</button>} />
      <Loaded query={q}>{(list) => list.length === 0 ? (
        <EmptyState icon={Building2} title="No properties yet" message="Add your boarding house to start receiving reservations." action={<button className="btn btn-primary" onClick={() => setEditing('new')}>Add property</button>} />
      ) : (
        <ul className="grid gap-5 md:grid-cols-2">{list.map((p) => (
          <li key={p.id} className="card flex flex-col overflow-hidden sm:flex-row md:flex-col xl:flex-row">
            <Img src={p.cover_url} alt="" className="aspect-[16/9] w-full sm:aspect-auto sm:w-44 md:aspect-[16/9] md:w-full xl:aspect-auto xl:w-44" />
            <div className="flex flex-1 flex-col p-5">
              <div className="flex flex-wrap items-center gap-2"><h2 className="font-bold">{p.name}</h2><StatusBadge status={p.status} kind="property" /></div>
              <p className="mt-1 text-sm text-slate-500">{p.city} · {p.rooms.filter((r) => !r.is_archived).length} rooms · {p.available_spaces} available</p>
              {p.admin_remarks && ['rejected', 'unpublished'].includes(p.status) && <p className="mt-2 rounded-lg bg-red-50 p-2 text-xs text-red-700">Admin: {p.admin_remarks}</p>}
              <div className="mt-auto flex flex-wrap gap-2 pt-4">
                <button className="btn btn-secondary btn-sm" onClick={() => setEditing(p)}><Pencil className="size-4" /> Edit</button>
                <Link to={`/landlord/rooms?property=${p.id}`} className="btn btn-secondary btn-sm"><DoorOpen className="size-4" /> Rooms</Link>
                <Link to={`/properties/${p.id}`} className="btn btn-ghost btn-sm"><Eye className="size-4" /> Preview</Link>
                {['unpublished', 'rejected', 'archived'].includes(p.status) && <Btn busy={busy === p.id} onClick={() => status(p, 'pending')}><Send className="size-4" /> Resubmit</Btn>}
                {p.status !== 'archived' && <Btn busy={busy === p.id} className="btn btn-ghost btn-sm !text-red-600" onClick={() => status(p, 'archived')}><Archive className="size-4" /> Archive</Btn>}
              </div>
            </div>
          </li>))}
        </ul>
      )}</Loaded>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add property' : 'Edit property'} size="lg">
        {editing && <PropertyForm initial={editing === 'new' ? null : editing} onDone={() => { setEditing(null); q.reload({ silent: true }) }} />}
      </Modal>
    </>
  )
}

// ============================== ROOMS ==============================
function RoomForm({ propertyId, initial, onDone }) {
  const { toast } = useUI()
  const { busy, run } = useAction(toast)
  const [f, setF] = useState(initial || { room_number: '', room_type: 'single', monthly_rent: '', capacity: 1, description: '' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const min = initial ? initial.occupied + initial.held : 1
  const submit = async (e) => {
    e.preventDefault()
    if (await run('room', () => api.saveRoom({ ...f, property_id: propertyId }), initial ? 'Room updated.' : 'Room added.')) onDone()
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Room number" htmlFor="rf-num"><input id="rf-num" className="input" required maxLength={20} value={f.room_number} onChange={set('room_number')} /></Field>
        <Field label="Room type" htmlFor="rf-type"><select id="rf-type" className="input" value={f.room_type} onChange={set('room_type')}>{Object.entries(ROOM_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Monthly rent (₱)" htmlFor="rf-rent"><input id="rf-rent" type="number" inputMode="decimal" min="1" step="0.01" required className="input" value={f.monthly_rent} onChange={set('monthly_rent')} /></Field>
        <Field label="Capacity (persons)" htmlFor="rf-cap" hint={initial && min > 0 ? `Minimum ${min} (occupied + held).` : null}><input id="rf-cap" type="number" inputMode="numeric" min={Math.max(1, min)} max="50" step="1" required className="input" value={f.capacity} onChange={set('capacity')} /></Field>
      </div>
      <Field label="Description (optional)" htmlFor="rf-desc"><textarea id="rf-desc" className="input min-h-20" value={f.description || ''} onChange={set('description')} /></Field>
      <button className="btn btn-primary w-full" disabled={busy === 'room'}>{busy === 'room' && <Spinner className="size-4 !text-white" />}{initial ? 'Save room' : 'Add room'}</button>
    </form>
  )
}

export function LandlordRooms() {
  const q = useAsync(() => api.landlordProperties(), [])
  const [params, setParams] = useSearchParams()
  const { confirm, toast } = useUI()
  const { busy, run } = useAction(toast)
  const [editing, setEditing] = useState(null)
  return (
    <>
      <PageHeader title="Rooms" subtitle="Manage prices, capacity and availability." />
      <Loaded query={q}>{(props) => {
        if (props.length === 0) return <EmptyState icon={DoorOpen} title="Add a property first" action={<Link to="/landlord/properties" className="btn btn-primary">Go to properties</Link>} />
        const p = props.find((x) => x.id === params.get('property')) || props[0]
        const archive = async (r) => {
          const { ok } = r.is_archived ? { ok: true } : await confirm({ title: 'Archive room?', message: `Room ${r.room_number} will no longer accept reservations.`, confirmText: 'Archive', tone: 'danger' })
          if (ok && (await run(r.id, () => api.setRoomArchived(r.id, !r.is_archived), r.is_archived ? 'Room restored.' : 'Room archived.'))) q.reload({ silent: true })
        }
        const maintenance = async (r) => {
          const on = !r.under_maintenance
          const { ok } = await confirm(on
            ? { title: 'Mark room under maintenance?', message: `Room ${r.room_number} will stop accepting new reservations. Current tenants and approved holds are not affected.`, confirmText: 'Mark under maintenance' }
            : { title: 'Reopen room?', message: `Room ${r.room_number} will accept reservations again.`, confirmText: 'Reopen' })
          if (ok && (await run(r.id + 'm', () => api.setRoomMaintenance(r.id, on), on ? 'Room marked under maintenance.' : 'Room reopened.'))) q.reload({ silent: true })
        }
        return (
          <>
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <select className="input sm:max-w-sm" aria-label="Property" value={p.id} onChange={(e) => setParams({ property: e.target.value })}>
                {props.map((x) => <option key={x.id} value={x.id}>{x.name}{x.status === 'archived' ? ' (archived)' : ''}</option>)}
              </select>
              <button className="btn btn-primary" onClick={() => setEditing('new')}><Plus className="size-4" /> Add room</button>
            </div>
            {p.rooms.length === 0 ? <EmptyState icon={DoorOpen} title="No rooms yet" message="Add rooms with their type, price and capacity." action={<button className="btn btn-primary" onClick={() => setEditing('new')}>Add room</button>} /> : (
              <div className="card table-wrap">
                <table className="table">
                  <thead><tr><th>Room</th><th>Type</th><th>Rent</th><th>Capacity</th><th>Occupied</th><th>Reserved</th><th>Available</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
                  <tbody>{p.rooms.map((r) => (
                    <tr key={r.id} className={r.is_archived ? 'opacity-60' : ''}>
                      <td className="font-semibold">{r.room_number}</td>
                      <td className="whitespace-nowrap">{ROOM_TYPES[r.room_type]}</td>
                      <td className="whitespace-nowrap">{formatPeso(r.monthly_rent)}</td>
                      <td>{r.capacity}</td><td>{r.occupied}</td><td>{r.held}</td>
                      <td><Badge tone={r.available ? 'green' : 'slate'}>{r.available}</Badge></td>
                      <td className="whitespace-nowrap">{r.is_archived ? <Badge>Archived</Badge> : r.under_maintenance ? <Badge tone="amber">Maintenance</Badge> : r.available ? <Badge tone="green">Open</Badge> : <Badge>Full</Badge>}</td>
                      <td><div className="flex justify-end gap-1">
                        <button className="btn btn-ghost btn-sm" onClick={() => setEditing(r)} aria-label={`Edit room ${r.room_number}`}><Pencil className="size-4" /></button>
                        {!r.is_archived && <Btn busy={busy === r.id + 'm'} className={`btn btn-ghost btn-sm ${r.under_maintenance ? '!text-amber-700' : ''}`} onClick={() => maintenance(r)} aria-label={r.under_maintenance ? `Reopen room ${r.room_number}` : `Mark room ${r.room_number} under maintenance`} title={r.under_maintenance ? 'Reopen room' : 'Mark under maintenance'}><Wrench className="size-4" /></Btn>}
                        <Btn busy={busy === r.id} className="btn btn-ghost btn-sm" onClick={() => archive(r)} aria-label={r.is_archived ? 'Restore room' : 'Archive room'}>{r.is_archived ? <RotateCcw className="size-4" /> : <Archive className="size-4" />}</Btn>
                      </div></td>
                    </tr>))}
                  </tbody>
                </table>
              </div>
            )}
            <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? `Add room · ${p.name}` : `Edit room ${editing?.room_number}`}>
              {editing && <RoomForm propertyId={p.id} initial={editing === 'new' ? null : editing} onDone={() => { setEditing(null); q.reload({ silent: true }) }} />}
            </Modal>
          </>
        )
      }}</Loaded>
    </>
  )
}

// ============================== RESERVATIONS ==============================
export function LandlordReservations() {
  const q = useAsync(() => api.landlordReservations(), [])
  const [tab, setTab] = useState('pending')
  const { confirm, toast } = useUI()
  const { busy, run } = useAction(toast)
  const act = async (r, kind) => {
    const name = r.tenant?.full_name || 'the tenant'
    const cfg = {
      approve: { title: 'Approve reservation?', message: `This holds one space in Room ${r.room.room_number} for ${name}.`, confirmText: 'Approve', input: { label: 'Message to tenant (optional)' }, fn: (v) => api.approveReservation(r.id, v), ok: 'Reservation approved. One space is now held.' },
      reject: { title: 'Reject reservation?', message: `${name} will be notified.`, confirmText: 'Reject', tone: 'danger', input: { label: 'Reason (optional)' }, fn: (v) => api.rejectReservation(r.id, v), ok: 'Reservation rejected.' },
      cancel: { title: 'Cancel approved reservation?', message: 'The held space will be released.', confirmText: 'Cancel reservation', tone: 'danger', fn: () => api.cancelReservation(r.id), ok: 'Reservation cancelled. Space released.' },
      movein: { title: 'Confirm move-in?', message: `${name} becomes an active tenant of Room ${r.room.room_number}. The held space converts to occupied. If the tenant is transferring, their previous landlord must complete their move-out first.`, confirmText: 'Confirm move-in', fn: () => api.confirmMoveIn(r.id), ok: 'Move-in confirmed. Tenancy is now active.' },
    }[kind]
    const { ok, value } = await confirm(cfg)
    if (ok && (await run(r.id + kind, () => cfg.fn(value), cfg.ok))) q.reload({ silent: true })
  }
  return (
    <>
      <PageHeader title="Reservations" subtitle="Review requests and confirm move-ins." />
      <Loaded query={q}>{(list) => {
        const count = (s) => list.filter((r) => r.status === s).length
        const shown = tab === 'all' ? list : list.filter((r) => r.status === tab)
        return (
          <>
            <Tabs value={tab} onChange={setTab} tabs={[{ value: 'pending', label: 'Pending', count: count('pending') }, { value: 'approved', label: 'Approved', count: count('approved') }, { value: 'all', label: 'All', count: list.length }]} />
            {shown.length === 0 ? <EmptyState icon={CalendarCheck} title="Nothing here" message={tab === 'pending' ? 'New reservation requests will appear here.' : 'No reservations in this view.'} /> : (
              <ul className="space-y-4">{shown.map((r) => (
                <li key={r.id} className="card p-5">
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2"><h2 className="font-bold">{r.tenant?.full_name}</h2><StatusBadge status={r.status} /></div>
                      <p className="mt-1 text-sm text-slate-600">{r.property.name} · Room {r.room.room_number} ({ROOM_TYPES[r.room.room_type]})</p>
                      <p className="mt-1 text-sm text-slate-500">Move-in {formatDate(r.move_in_date)} · {r.contact_phone} · <span className="break-all">{r.tenant?.email}</span></p>
                      {r.status === 'approved' && <p className="mt-1 text-xs font-medium text-brand-800">Space held until {formatDate(r.hold_until || r.move_in_date)} — expires automatically if move-in is not confirmed.</p>}
                      {r.landlord_remarks && r.status !== 'pending' && <p className="mt-1 text-xs text-slate-500">Remarks: {r.landlord_remarks}</p>}
                      {r.message && <p className="mt-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">“{r.message}”</p>}
                      <p className="mt-2 text-xs text-slate-400">Requested {formatDateTime(r.created_at)}</p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      {r.status === 'pending' && <>
                        <Btn busy={busy === r.id + 'approve'} className="btn btn-primary btn-sm" onClick={() => act(r, 'approve')}><Check className="size-4" /> Approve</Btn>
                        <Btn busy={busy === r.id + 'reject'} onClick={() => act(r, 'reject')}><X className="size-4" /> Reject</Btn>
                      </>}
                      {r.status === 'approved' && <>
                        <Btn busy={busy === r.id + 'movein'} className="btn btn-primary btn-sm" onClick={() => act(r, 'movein')}><KeyRound className="size-4" /> Confirm move-in</Btn>
                        <Btn busy={busy === r.id + 'cancel'} className="btn btn-ghost btn-sm !text-red-600" onClick={() => act(r, 'cancel')}>Cancel</Btn>
                      </>}
                    </div>
                  </div>
                </li>))}
              </ul>
            )}
          </>
        )
      }}</Loaded>
    </>
  )
}

// ============================== TENANTS + BILLS ==============================
function BillForm({ tenancies, initialTenancy, onDone }) {
  const { toast } = useUI()
  const { busy, run } = useAction(toast)
  const first = tenancies.find((t) => t.id === initialTenancy) || tenancies[0]
  const today = todayManila()
  const due = new Date(today + 'T00:00:00Z'); due.setUTCDate(due.getUTCDate() + 5)
  const [f, setF] = useState({ tenancy_id: first?.id || '', billing_month: today.slice(0, 7), amount: first?.monthly_rent || '', due_date: due.toISOString().slice(0, 10), notes: '' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault()
    if (await run('bill', () => api.createBill(f), 'Bill created and tenant notified.')) onDone()
  }
  if (!first) return <p className="text-sm text-slate-500">You have no active tenants to bill.</p>
  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Tenant" htmlFor="b-t">
        <select id="b-t" className="input" value={f.tenancy_id} onChange={(e) => { const t = tenancies.find((x) => x.id === e.target.value); setF({ ...f, tenancy_id: t.id, amount: t.monthly_rent }) }}>
          {tenancies.map((t) => <option key={t.id} value={t.id}>{t.tenant?.full_name} · {t.property.name} Rm {t.room.room_number}</option>)}
        </select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Billing month" htmlFor="b-m" hint="One bill per tenant per month."><input id="b-m" type="month" required className="input" value={f.billing_month} onChange={set('billing_month')} /></Field>
        <Field label="Due date" htmlFor="b-d"><input id="b-d" type="date" required className="input" value={f.due_date} onChange={set('due_date')} /></Field>
      </div>
      <Field label="Amount (₱)" htmlFor="b-a"><input id="b-a" type="number" min="1" step="0.01" required inputMode="decimal" className="input" value={f.amount} onChange={set('amount')} /></Field>
      <Field label="Notes (optional)" htmlFor="b-n"><input id="b-n" className="input" maxLength={200} placeholder="e.g. Includes water" value={f.notes} onChange={set('notes')} /></Field>
      <button className="btn btn-primary w-full" disabled={busy === 'bill'}>{busy === 'bill' && <Spinner className="size-4 !text-white" />}Create bill</button>
    </form>
  )
}

export function LandlordTenants() {
  const q = useAsync(() => api.landlordTenancies(), [])
  const [tab, setTab] = useState('active')
  const [billFor, setBillFor] = useState(null)
  const { confirm, toast } = useUI()
  const { busy, run } = useAction(toast)
  const end = async (t) => {
    const { ok } = await confirm({ title: 'End tenancy?', message: `${t.tenant?.full_name} will move out of Room ${t.room.room_number} and the space will be released.`, confirmText: 'End tenancy', tone: 'danger' })
    if (ok && (await run(t.id, () => api.endTenancy(t.id), 'Tenancy ended. Space released.'))) q.reload({ silent: true })
  }
  return (
    <>
      <PageHeader title="Tenants" subtitle="Active and past tenancies across your properties." />
      <Loaded query={q}>{(list) => {
        const active = list.filter((t) => t.status === 'active')
        const shown = tab === 'active' ? active : list.filter((t) => t.status === 'ended')
        return (
          <>
            <Tabs value={tab} onChange={setTab} tabs={[{ value: 'active', label: 'Active', count: active.length }, { value: 'ended', label: 'Past', count: list.length - active.length }]} />
            {shown.length === 0 ? <EmptyState icon={Users} title={tab === 'active' ? 'No active tenants' : 'No past tenants'} message={tab === 'active' ? 'Confirm a move-in from Reservations to add tenants.' : null} /> : (
              <div className="card table-wrap">
                <table className="table">
                  <thead><tr><th>Tenant</th><th>Property / Room</th><th>Rent</th><th>Since</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
                  <tbody>{shown.map((t) => (
                    <tr key={t.id}>
                      <td><p className="font-semibold">{t.tenant?.full_name}</p><p className="text-xs text-slate-500">{t.tenant?.phone} · {t.tenant?.email}</p></td>
                      <td className="whitespace-nowrap">{t.property.name}<br /><span className="text-xs text-slate-500">Room {t.room.room_number}</span></td>
                      <td className="whitespace-nowrap">{formatPeso(t.monthly_rent)}</td>
                      <td className="whitespace-nowrap">{formatDate(t.start_date)}{t.end_date && <><br /><span className="text-xs text-slate-500">to {formatDate(t.end_date)}</span></>}</td>
                      <td><StatusBadge status={t.status} /></td>
                      <td>{t.status === 'active' && <div className="flex justify-end gap-2">
                        <button className="btn btn-secondary btn-sm" onClick={() => setBillFor(t.id)}><ReceiptText className="size-4" /> Bill</button>
                        <Btn busy={busy === t.id} className="btn btn-ghost btn-sm !text-red-600" onClick={() => end(t)}>End</Btn>
                      </div>}</td>
                    </tr>))}
                  </tbody>
                </table>
              </div>
            )}
            <Modal open={!!billFor} onClose={() => setBillFor(null)} title="Create rent bill">
              {billFor && <BillForm tenancies={active} initialTenancy={billFor} onDone={() => setBillFor(null)} />}
            </Modal>
          </>
        )
      }}</Loaded>
    </>
  )
}

// ============================== PAYMENTS ==============================
function RecordPaymentForm({ bill, onDone }) {
  const { toast } = useUI()
  const { busy, run } = useAction(toast)
  const [f, setF] = useState({ amount: billBalance(bill), method: 'cash', reference_no: '' })
  const submit = async (e) => {
    e.preventDefault()
    if (await run('rec', () => api.recordPayment({ bill_id: bill.id, ...f }), 'Payment recorded and verified.')) onDone()
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="rounded-xl bg-brand-50 p-3 text-sm">{bill.tenant?.full_name} · {formatMonth(bill.billing_month)} · Balance <b>{formatPeso(billBalance(bill))}</b></p>
      <Field label="Amount received (₱)" htmlFor="rp-a"><input id="rp-a" type="number" min="1" step="0.01" max={billBalance(bill)} required inputMode="decimal" className="input" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
      <Field label="Method" htmlFor="rp-m"><select id="rp-m" className="input" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>{Object.entries(PAYMENT_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
      <Field label="Reference / receipt no. (optional)" htmlFor="rp-r"><input id="rp-r" className="input" maxLength={60} value={f.reference_no} onChange={(e) => setF({ ...f, reference_no: e.target.value })} /></Field>
      <button className="btn btn-primary w-full" disabled={busy === 'rec'}>{busy === 'rec' && <Spinner className="size-4 !text-white" />}Record payment</button>
    </form>
  )
}

export function LandlordPayments() {
  const q = useAsync(async () => {
    const [payments, bills, tenancies] = await Promise.all([api.landlordPayments(), api.landlordBills(), api.landlordTenancies()])
    return { payments, bills, tenancies: tenancies.filter((t) => t.status === 'active') }
  }, [])
  const [tab, setTab] = useState('pending')
  const [modal, setModal] = useState(null) // { type: 'bill' } | { type: 'record', bill }
  const { confirm, toast } = useUI()
  const { busy, run } = useAction(toast)
  const done = () => { setModal(null); q.reload({ silent: true }) }
  const verify = async (p) => {
    const { ok } = await confirm({ title: 'Verify payment?', message: `Confirm you received ${formatPeso(p.amount)} via ${PAYMENT_METHODS[p.method]}${p.reference_no ? ` (ref ${p.reference_no})` : ''}. This reduces the tenant's balance.`, confirmText: 'Verify' })
    if (ok && (await run(p.id, () => api.verifyPayment(p.id), 'Payment verified.'))) q.reload({ silent: true })
  }
  const reject = async (p) => {
    const { ok, value } = await confirm({ title: 'Reject payment?', message: 'The tenant will be notified with your reason.', confirmText: 'Reject', tone: 'danger', input: { label: 'Reason', placeholder: 'e.g. Reference number not found', required: true } })
    if (ok && (await run(p.id, () => api.rejectPayment(p.id, value), 'Payment rejected.'))) q.reload({ silent: true })
  }
  return (
    <>
      <PageHeader title="Payments" subtitle="Create bills, verify submitted proofs and record cash payments."
        actions={<button className="btn btn-primary" onClick={() => setModal({ type: 'bill' })}><Plus className="size-4" /> Create bill</button>} />
      <DemoNote />
      <Loaded query={q}>{({ payments, bills, tenancies }) => {
        const pending = payments.filter((p) => p.status === 'pending')
        return (
          <>
            <Tabs value={tab} onChange={setTab} tabs={[{ value: 'pending', label: 'To verify', count: pending.length }, { value: 'bills', label: 'Bills', count: bills.length }, { value: 'history', label: 'All payments', count: payments.length }]} />
            {tab === 'pending' && (pending.length === 0 ? <EmptyState icon={Wallet} title="No payments to verify" message="Tenant submissions will appear here." /> : (
              <ul className="space-y-4">{pending.map((p) => (
                <li key={p.id} className="card flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2"><span className="text-lg font-bold">{formatPeso(p.amount)}</span><Badge>{PAYMENT_METHODS[p.method]}</Badge><StatusBadge status={p.status} kind="payment" /></div>
                    <p className="mt-1 text-sm text-slate-600">{p.tenant?.full_name} · {p.property.name} · {p.bill && formatMonth(p.bill.billing_month)}</p>
                    <p className="text-sm text-slate-500">{p.reference_no ? `Ref ${p.reference_no} · ` : ''}Submitted {formatDateTime(p.created_at)}</p>
                    {p.bill && <p className="text-xs text-slate-400">Bill balance: {formatPeso(billBalance(p.bill))}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <PrivateImageButton bucket="payment-proofs" path={p.proof_path} label="View proof" />
                    <Btn busy={busy === p.id} className="btn btn-primary btn-sm" onClick={() => verify(p)}><Check className="size-4" /> Verify</Btn>
                    <Btn busy={busy === p.id} onClick={() => reject(p)}><X className="size-4" /> Reject</Btn>
                  </div>
                </li>))}
              </ul>
            ))}
            {tab === 'bills' && (bills.length === 0 ? <EmptyState icon={ReceiptText} title="No bills yet" action={<button className="btn btn-primary" onClick={() => setModal({ type: 'bill' })}>Create bill</button>} /> : (
              <div className="card table-wrap">
                <table className="table">
                  <thead><tr><th>Tenant</th><th>Month</th><th>Due</th><th>Amount</th><th>Paid</th><th>Balance</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
                  <tbody>{bills.map((b) => (
                    <tr key={b.id}>
                      <td><p className="font-semibold whitespace-nowrap">{b.tenant?.full_name}</p><p className="text-xs text-slate-500">{b.property.name}</p></td>
                      <td className="whitespace-nowrap">{formatMonth(b.billing_month)}</td>
                      <td className="whitespace-nowrap">{formatDate(b.due_date)}</td>
                      <td>{formatPeso(b.amount)}</td><td>{formatPeso(b.amount_paid)}</td><td className="font-semibold">{formatPeso(billBalance(b))}</td>
                      <td><StatusBadge status={billStatus(b)} /></td>
                      <td className="text-right">{billBalance(b) > 0 && <button className="btn btn-secondary btn-sm" onClick={() => setModal({ type: 'record', bill: b })}><Banknote className="size-4" /> Record</button>}</td>
                    </tr>))}
                  </tbody>
                </table>
              </div>
            ))}
            {tab === 'history' && (payments.length === 0 ? <EmptyState icon={Wallet} title="No payments yet" /> : (
              <div className="card table-wrap">
                <table className="table">
                  <thead><tr><th>Date</th><th>Tenant</th><th>Month</th><th>Amount</th><th>Method</th><th>Status</th><th /></tr></thead>
                  <tbody>{payments.map((p) => (
                    <tr key={p.id}>
                      <td className="whitespace-nowrap">{formatDate(p.created_at)}</td>
                      <td className="whitespace-nowrap">{p.tenant?.full_name}</td>
                      <td className="whitespace-nowrap">{p.bill && formatMonth(p.bill.billing_month)}</td>
                      <td className="font-semibold">{formatPeso(p.amount)}</td>
                      <td>{PAYMENT_METHODS[p.method]}{p.reference_no && <p className="text-xs text-slate-500">{p.reference_no}</p>}</td>
                      <td><StatusBadge status={p.status} kind="payment" />{p.remarks && <p className="mt-1 text-xs text-slate-500">{p.remarks}</p>}</td>
                      <td className="text-right"><PrivateImageButton bucket="payment-proofs" path={p.proof_path} label="Proof" /></td>
                    </tr>))}
                  </tbody>
                </table>
              </div>
            ))}
            <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.type === 'record' ? 'Record payment' : 'Create rent bill'}>
              {modal?.type === 'bill' && <BillForm tenancies={tenancies} onDone={done} />}
              {modal?.type === 'record' && <RecordPaymentForm bill={modal.bill} onDone={done} />}
            </Modal>
          </>
        )
      }}</Loaded>
    </>
  )
}

// ============================== MAINTENANCE ==============================
function MaintenanceUpdate({ request, onDone }) {
  const { toast } = useUI()
  const { busy, run } = useAction(toast)
  const [status, setStatus] = useState(request.status)
  const [remarks, setRemarks] = useState(request.landlord_remarks || '')
  const submit = async (e) => {
    e.preventDefault()
    if (await run('m', () => api.updateMaintenance(request.id, { status, remarks }), 'Request updated. Tenant notified.')) onDone()
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{request.description}</p>
      <fieldset>
        <legend className="label">Status</legend>
        <div className="grid grid-cols-3 gap-2">
          {[['pending', 'Pending'], ['in_progress', 'In progress'], ['resolved', 'Resolved']].map(([v, l]) => (
            <label key={v} className={`flex min-h-11 cursor-pointer items-center justify-center rounded-xl border text-sm font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500 ${status === v ? 'border-brand-700 bg-brand-50 text-brand-800' : 'border-slate-300'}`}>
              <input type="radio" name="mstatus" className="sr-only" value={v} checked={status === v} onChange={() => setStatus(v)} />{l}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Remarks to tenant" htmlFor="mu-r"><textarea id="mu-r" className="input min-h-24" maxLength={500} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="e.g. Plumber scheduled for Saturday" /></Field>
      <button className="btn btn-primary w-full" disabled={busy === 'm'}>{busy === 'm' && <Spinner className="size-4 !text-white" />}Save update</button>
    </form>
  )
}

export function LandlordMaintenance() {
  const q = useAsync(() => api.landlordMaintenance(), [])
  const [tab, setTab] = useState('open')
  const [editing, setEditing] = useState(null)
  return (
    <>
      <PageHeader title="Maintenance" subtitle="Respond to tenant concerns." />
      <Loaded query={q}>{(list) => {
        const open = list.filter((m) => m.status !== 'resolved')
        const shown = tab === 'open' ? open : list.filter((m) => m.status === 'resolved')
        return (
          <>
            <Tabs value={tab} onChange={setTab} tabs={[{ value: 'open', label: 'Open', count: open.length }, { value: 'resolved', label: 'Resolved', count: list.length - open.length }]} />
            {shown.length === 0 ? <EmptyState icon={Wrench} title={tab === 'open' ? 'No open requests' : 'No resolved requests'} /> : (
              <ul className="grid gap-4 md:grid-cols-2">{shown.map((m) => (
                <li key={m.id} className="card flex flex-col p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">{MAINTENANCE_CATEGORIES[m.category]}</h2><StatusBadge status={m.status} /></div>
                  <p className="mt-1 text-xs text-slate-500">{m.tenant?.full_name} · {m.property.name} · Room {m.room.room_number} · {formatDateTime(m.created_at)}</p>
                  <p className="mt-3 text-sm text-slate-700">{m.description}</p>
                  {m.landlord_remarks && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm"><b>Your remarks:</b> {m.landlord_remarks}</p>}
                  <div className="mt-auto flex flex-wrap gap-2 pt-4">
                    <button className="btn btn-primary btn-sm" onClick={() => setEditing(m)}><Pencil className="size-4" /> Update</button>
                    <PrivateImageButton bucket="maintenance-photos" path={m.photo_path} />
                  </div>
                </li>))}
              </ul>
            )}
          </>
        )
      }}</Loaded>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing ? `${MAINTENANCE_CATEGORIES[editing.category]} request` : ''}>
        {editing && <MaintenanceUpdate request={editing} onDone={() => { setEditing(null); q.reload({ silent: true }) }} />}
      </Modal>
    </>
  )
}

// ============================== MOVE-OUT REQUESTS ==============================
function CompleteMoveOutForm({ request, balance, onDone }) {
  const { toast } = useUI()
  const { busy, run } = useAction(toast)
  const today = todayManila()
  const [date, setDate] = useState(request.requested_move_out_date < today ? request.requested_move_out_date : today)
  const [remarks, setRemarks] = useState('')
  const min = request.tenancy?.start_date || undefined
  const submit = async (e) => {
    e.preventDefault()
    if (await run('done', () => api.completeMoveOut(request.id, date, remarks), 'Move-out completed. Tenancy ended and space released.')) onDone()
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="rounded-xl bg-slate-50 p-3 text-sm">{request.tenant?.full_name} · {request.property.name} · Room {request.room.room_number}<br /><span className="text-slate-500">Requested date: {formatDate(request.requested_move_out_date)}</span></p>
      <Field label="Actual move-out date" htmlFor="mo-actual" hint="Cannot be in the future."><input id="mo-actual" type="date" required className="input" min={min} max={today} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field label="Remarks (optional)" htmlFor="mo-rm"><textarea id="mo-rm" className="input min-h-20" maxLength={1000} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="e.g. Keys returned, room inspected" /></Field>
      {balance > 0 && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Outstanding balance of <b>{formatPeso(balance)}</b> stays on record and can still be collected after move-out.</p>}
      <p className="text-xs text-slate-500">This ends the tenancy, frees the space and keeps all bills, payments and history.</p>
      <button className="btn btn-primary w-full" disabled={busy === 'done'}>{busy === 'done' && <Spinner className="size-4 !text-white" />}Complete move-out</button>
    </form>
  )
}

export function LandlordMoveOuts() {
  const q = useAsync(async () => {
    const [list, bills] = await Promise.all([api.landlordMoveOuts(), api.landlordBills()])
    return { list, bills }
  }, [])
  const [tab, setTab] = useState('open')
  const [completing, setCompleting] = useState(null)
  const { confirm, toast } = useUI()
  const { busy, run } = useAction(toast)
  const review = async (m, approve) => {
    const { ok, value } = await confirm(approve
      ? { title: 'Approve move-out date?', message: `${m.tenant?.full_name} plans to move out on ${formatDate(m.requested_move_out_date)}. The tenancy stays active until you complete the move-out.`, confirmText: 'Approve', input: { label: 'Remarks to tenant (optional)' } }
      : { title: 'Reject move-out request?', message: 'The tenant stays in the room and will be notified.', confirmText: 'Reject', tone: 'danger', input: { label: 'Reason', placeholder: 'e.g. Please give 30 days notice', required: true } })
    if (ok && (await run(m.id, () => api.reviewMoveOut(m.id, approve, value), approve ? 'Move-out approved.' : 'Move-out rejected.'))) q.reload({ silent: true })
  }
  return (
    <>
      <PageHeader title="Move-out Requests" subtitle="Review move-out dates, check balances and complete move-outs." />
      <Loaded query={q}>{({ list, bills }) => {
        const balanceOf = (tid) => bills.filter((b) => b.tenancy_id === tid).reduce((s, b) => s + billBalance(b), 0)
        const open = list.filter((m) => ['pending', 'approved'].includes(m.status))
        const shown = tab === 'open' ? open : list.filter((m) => !['pending', 'approved'].includes(m.status))
        return (
          <>
            <Tabs value={tab} onChange={setTab} tabs={[{ value: 'open', label: 'Open', count: open.length }, { value: 'closed', label: 'Closed', count: list.length - open.length }]} />
            {shown.length === 0 ? <EmptyState icon={LogOut} title={tab === 'open' ? 'No open move-out requests' : 'No closed requests yet'} message={tab === 'open' ? "Tenants' move-out requests will appear here." : null} /> : (
              <ul className="space-y-4">{shown.map((m) => {
                const bal = balanceOf(m.tenancy_id)
                return (
                  <li key={m.id} className="card p-5">
                    <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2"><h2 className="font-bold">{m.tenant?.full_name}</h2><StatusBadge status={m.status} /></div>
                        <p className="mt-1 text-sm text-slate-600">{m.property.name} · Room {m.room.room_number}</p>
                        <p className="mt-1 text-sm text-slate-500">Requested move-out: <b className="text-slate-700">{formatDate(m.requested_move_out_date)}</b>{m.actual_move_out_date && <> · Actual: <b className="text-slate-700">{formatDate(m.actual_move_out_date)}</b></>}</p>
                        <p className="mt-2 text-sm"><b>Reason:</b> {m.reason}</p>
                        {m.remarks && <p className="mt-1 text-sm text-slate-600"><b>Tenant remarks:</b> {m.remarks}</p>}
                        {m.landlord_remarks && <p className="mt-2 rounded-xl bg-slate-50 p-3 text-sm"><b>Your remarks:</b> {m.landlord_remarks}</p>}
                        <p className="mt-2 text-sm">Outstanding balance: {bal > 0 ? <b className="text-amber-700">{formatPeso(bal)}</b> : <span className="text-brand-700">Settled</span>}</p>
                        <p className="mt-1 text-xs text-slate-400">Submitted {formatDateTime(m.created_at)}</p>
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        {m.status === 'pending' && <>
                          <Btn busy={busy === m.id} className="btn btn-primary btn-sm" onClick={() => review(m, true)}><Check className="size-4" /> Approve</Btn>
                          <Btn busy={busy === m.id} onClick={() => review(m, false)}><X className="size-4" /> Reject</Btn>
                        </>}
                        {m.status === 'approved' && <button className="btn btn-primary btn-sm" onClick={() => setCompleting(m)}><LogOut className="size-4" /> Complete move-out</button>}
                      </div>
                    </div>
                  </li>)
              })}</ul>
            )}
            <Modal open={!!completing} onClose={() => setCompleting(null)} title="Complete move-out">
              {completing && <CompleteMoveOutForm request={completing} balance={balanceOf(completing.tenancy_id)} onDone={() => { setCompleting(null); q.reload({ silent: true }) }} />}
            </Modal>
          </>
        )
      }}</Loaded>
    </>
  )
}
