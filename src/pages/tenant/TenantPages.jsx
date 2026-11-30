import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, CalendarCheck, BedDouble, Wallet, CalendarClock, Banknote, Wrench, Plus, MapPin, Upload, DoorOpen, History, ArrowRightLeft } from 'lucide-react'
import { api } from '../../services/api'
import { useAsync, useAction } from '../../hooks/useAsync'
import { useAuth } from '../../context/AuthContext'
import { useUI } from '../../context/UIContext'
import { PageHeader, StatCard, EmptyState, StatusBadge, Modal, Field, Spinner, Tabs, Badge } from '../../components/ui'
import { Loaded, FileInput, PrivateImageButton, Row, LandlordContact } from '../../components/shared'
import { billBalance, billStatus, formatDate, formatMonth, formatPeso, formatDateTime, todayManila } from '../../lib/format'
import { MAINTENANCE_CATEGORIES, PAYMENT_METHODS, ROOM_TYPES } from '../../lib/constants'

const FindCta = <Link to="/tenant/find" className="btn btn-primary"><Search className="size-4" /> Find a room</Link>
const NoRoom = ({ what }) => <EmptyState icon={BedDouble} title="You don't have an active room yet" message={`${what} will appear here after your landlord confirms your move-in.`} action={FindCta} />

const pendingOf = (b) => b.payments.filter((p) => p.status === 'pending').reduce((s, p) => s + Number(p.amount), 0)
const allPayments = (bills) => bills.flatMap((b) => b.payments.map((p) => ({ ...p, billing_month: b.billing_month }))).sort((a, b) => b.created_at.localeCompare(a.created_at))

function Section({ title, to, children }) {
  return (
    <section className="card p-5">
      <div className="mb-3 flex items-center justify-between"><h2 className="font-bold">{title}</h2><Link to={to} className="text-sm font-semibold text-brand-700">View all</Link></div>
      {children}
    </section>
  )
}
const Muted = ({ children }) => <p className="py-6 text-center text-sm text-slate-500">{children}</p>

export function TenantOverview() {
  const { profile } = useAuth()
  const q = useAsync(async () => {
    const [tenancy, bills, reservations, maintenance] = await Promise.all([api.myTenancy(), api.myBills(), api.myReservations(), api.myMaintenance()])
    return { tenancy, bills, reservations, maintenance }
  }, [])
  return (
    <>
      <PageHeader title={`Hello, ${profile.full_name.split(' ')[0]}`} subtitle="Here's what's happening with your stay." />
      <Loaded query={q}>{({ tenancy, bills, reservations, maintenance }) => {
        const unpaid = bills.filter((b) => billBalance(b) > 0).sort((a, b) => a.due_date.localeCompare(b.due_date))
        const balance = unpaid.reduce((s, b) => s + billBalance(b), 0)
        const latest = reservations[0]
        const payments = allPayments(bills).slice(0, 4)
        return (
          <div className="space-y-6">
            {!tenancy && <NoRoom what="Your rent and room details" />}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard icon={Banknote} label="Monthly rent" value={tenancy ? formatPeso(tenancy.monthly_rent) : '—'} hint={tenancy ? `Room ${tenancy.room.room_number}` : 'No active room'} />
              <StatCard icon={Wallet} tone={balance ? 'amber' : 'brand'} label="Outstanding balance" value={formatPeso(balance)} hint={balance ? `${unpaid.length} open bill${unpaid.length > 1 ? 's' : ''}` : 'All settled'} />
              <StatCard icon={CalendarClock} tone={unpaid[0] && billStatus(unpaid[0]) === 'overdue' ? 'red' : 'sky'} label="Next payment date" value={unpaid[0] ? formatDate(unpaid[0].due_date) : '—'} hint={unpaid[0] ? (billStatus(unpaid[0]) === 'overdue' ? 'Overdue' : formatMonth(unpaid[0].billing_month)) : 'Nothing due'} />
              <StatCard icon={CalendarCheck} tone="slate" label="Reservation status" value={latest ? <StatusBadge status={latest.status} /> : '—'} hint={latest ? `${latest.property.name} · Room ${latest.room.room_number}` : 'No requests yet'} />
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
              <Section title="Recent payments" to="/tenant/payments">
                {payments.length === 0 ? <Muted>No payments yet.</Muted> : (
                  <ul className="divide-y divide-slate-100">{payments.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                      <div><p className="text-sm font-semibold">{formatPeso(p.amount)} · {PAYMENT_METHODS[p.method]}</p><p className="text-xs text-slate-500">{formatMonth(p.billing_month)} · {formatDate(p.created_at)}</p></div>
                      <StatusBadge status={p.status} kind="payment" />
                    </li>))}
                  </ul>
                )}
              </Section>
              <Section title="Maintenance updates" to="/tenant/maintenance">
                {maintenance.length === 0 ? <Muted>No maintenance requests.</Muted> : (
                  <ul className="divide-y divide-slate-100">{maintenance.slice(0, 4).map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0"><p className="text-sm font-semibold">{MAINTENANCE_CATEGORIES[m.category]}</p><p className="truncate text-xs text-slate-500">{m.landlord_remarks || m.description}</p></div>
                      <StatusBadge status={m.status} />
                    </li>))}
                  </ul>
                )}
              </Section>
            </div>
          </div>
        )
      }}</Loaded>
    </>
  )
}

const isOpen = (r) => ['pending', 'approved'].includes(r.status)

function ReservationCard({ r, hasRoom, busy, onCancel }) {
  return (
    <li className="card p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2"><h2 className="font-bold">{r.property.name}</h2><StatusBadge status={r.status} />{isOpen(r) && hasRoom && <Badge tone="blue">Future reservation</Badge>}</div>
          <p className="mt-1 text-sm text-slate-600">Room {r.room.room_number} · {ROOM_TYPES[r.room.room_type]} · {formatPeso(r.room.monthly_rent)}/mo</p>
          <p className="mt-1 text-sm text-slate-500">Move-in: <b className="text-slate-700">{formatDate(r.move_in_date)}</b> · Requested {formatDate(r.created_at)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`/tenant/properties/${r.property_id}`} className="btn btn-secondary btn-sm">View property</Link>
          {isOpen(r) && <button className="btn btn-ghost btn-sm !text-red-600" disabled={busy} onClick={onCancel}>{busy && <Spinner className="size-4" />}Cancel</button>}
        </div>
      </div>
      {r.message && <p className="mt-3 text-sm text-slate-600"><b>Your message:</b> {r.message}</p>}
      {r.landlord_remarks && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700"><b>Landlord:</b> {r.landlord_remarks}</p>}
      {r.status === 'pending' && <p className="mt-3 text-xs text-slate-500">If the landlord doesn't respond before your move-in date, this request expires automatically.</p>}
      {r.status === 'approved' && (
        <p className="mt-3 rounded-xl bg-brand-50 p-3 text-sm text-brand-900">
          A space is held for you until <b>{formatDate(r.hold_until || r.move_in_date)}</b>.{' '}
          {hasRoom ? <>Before moving in, <Link to="/tenant/room" className="font-semibold underline">request a move-out</Link> from your current boarding house. The new landlord confirms your move-in after it is completed.</> : 'Your landlord will confirm your move-in.'}
        </p>
      )}
    </li>
  )
}

export function MyReservations() {
  const q = useAsync(async () => {
    const [list, tenancy] = await Promise.all([api.myReservations(), api.myTenancy()])
    return { list, tenancy }
  }, [])
  const { confirm, toast } = useUI()
  const { busy, run } = useAction(toast)
  const cancel = async (r, hasRoom) => {
    const { ok } = await confirm({ title: 'Cancel reservation?', message: `Your request for Room ${r.room.room_number} at ${r.property.name} will be cancelled${r.status === 'approved' ? ' and your held space released' : ''}.${hasRoom ? ' Your current room is not affected.' : ''}`, confirmText: 'Cancel reservation', cancelText: 'Keep it', tone: 'danger' })
    if (ok && (await run(r.id, () => api.cancelReservation(r.id), 'Reservation cancelled.'))) q.reload({ silent: true })
  }
  return (
    <>
      <PageHeader title="My Reservations" subtitle="Track your current and previous room requests." actions={FindCta} />
      <Loaded query={q}>{({ list, tenancy }) => {
        if (list.length === 0) return <EmptyState icon={CalendarCheck} title="No reservations yet" message="Find a room and send your first reservation request." action={FindCta} />
        const current = list.filter(isOpen), previous = list.filter((r) => !isOpen(r))
        const card = (r) => <ReservationCard key={r.id} r={r} hasRoom={!!tenancy} busy={busy === r.id} onCancel={() => cancel(r, !!tenancy)} />
        return (
          <div className="space-y-8">
            <section>
              <h2 className="mb-3 text-sm font-bold tracking-wide text-slate-500 uppercase">Current request</h2>
              {current.length ? <ul className="space-y-4">{current.map(card)}</ul> : <p className="card p-5 text-sm text-slate-500">No open reservation. {tenancy ? 'You can reserve another boarding house for a future move-in.' : ''}</p>}
            </section>
            {previous.length > 0 && (
              <section>
                <h2 className="mb-3 text-sm font-bold tracking-wide text-slate-500 uppercase">Previous requests</h2>
                <ul className="space-y-4">{previous.map(card)}</ul>
              </section>
            )}
          </div>
        )
      }}</Loaded>
    </>
  )
}

const MOVE_REASONS = ['Transferring to another boarding house', 'Cheaper rent elsewhere', 'Better facilities elsewhere', 'More convenient location', 'End of school term / graduation', 'Other']

function MoveOutForm({ tenancy, onDone }) {
  const { toast } = useUI()
  const { busy, run } = useAction(toast)
  const [f, setF] = useState({ requested_move_out_date: '', reason: MOVE_REASONS[0], other: '', remarks: '' })
  const [errors, setErrors] = useState({})
  const submit = async (e) => {
    e.preventDefault()
    const x = {}
    if (!f.requested_move_out_date) x.date = 'Choose your intended move-out date.'
    else if (f.requested_move_out_date < todayManila()) x.date = 'Date cannot be in the past.'
    const reason = f.reason === 'Other' ? f.other.trim() : f.reason
    if (reason.length < 3) x.reason = 'Tell your landlord the reason for moving out.'
    setErrors(x)
    if (Object.keys(x).length) return
    if (await run('mo', () => api.requestMoveOut({ requested_move_out_date: f.requested_move_out_date, reason, remarks: f.remarks }), 'Move-out request sent to your landlord.')) onDone()
  }
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <dl className="rounded-xl bg-slate-50 px-4 py-1 text-sm">
        <Row label="Boarding house">{tenancy.property.name}</Row>
        <Row label="Room">Room {tenancy.room.room_number} · {ROOM_TYPES[tenancy.room.room_type]}</Row>
      </dl>
      <Field label="Intended move-out date" htmlFor="mo-date" error={errors.date}>
        <input id="mo-date" type="date" className="input" min={todayManila()} value={f.requested_move_out_date} onChange={(e) => setF({ ...f, requested_move_out_date: e.target.value })} />
      </Field>
      <Field label="Reason for moving out" htmlFor="mo-reason" error={f.reason === 'Other' ? null : errors.reason}>
        <select id="mo-reason" className="input" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })}>{MOVE_REASONS.map((r) => <option key={r}>{r}</option>)}</select>
      </Field>
      {f.reason === 'Other' && <Field label="Please specify" htmlFor="mo-other" error={errors.reason}><input id="mo-other" className="input" maxLength={500} value={f.other} onChange={(e) => setF({ ...f, other: e.target.value })} /></Field>}
      <Field label="Remarks (optional)" htmlFor="mo-rem"><textarea id="mo-rem" className="input min-h-20" maxLength={1000} value={f.remarks} onChange={(e) => setF({ ...f, remarks: e.target.value })} placeholder="e.g. I will return the keys on my last day" /></Field>
      <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">Your room stays active until your landlord confirms the actual move-out. Unpaid balances remain on record after you move out.</p>
      <button className="btn btn-primary w-full" disabled={busy === 'mo'}>{busy === 'mo' ? <Spinner className="size-4 !text-white" /> : <DoorOpen className="size-4" />}Submit move-out request</button>
    </form>
  )
}

export function MyRoom() {
  const q = useAsync(async () => {
    const [t, history, bills, moveOuts, reservations] = await Promise.all([api.myTenancy(), api.myTenancies(), api.myBills(), api.myMoveOuts(), api.myReservations()])
    return { t, history, bills, moveOuts, reservations }
  }, [])
  const [open, setOpen] = useState(false)
  const { confirm, toast } = useUI()
  const { busy, run } = useAction(toast)
  const cancelMoveOut = async (m) => {
    const { ok } = await confirm({ title: 'Cancel move-out request?', message: 'You will stay in your current room.', confirmText: 'Cancel request', cancelText: 'Keep it', tone: 'danger' })
    if (ok && (await run(m.id, () => api.cancelMoveOut(m.id), 'Move-out request cancelled.'))) q.reload({ silent: true })
  }
  return (
    <>
      <PageHeader title="My Room" subtitle="Your current room, move-out requests and rental history." />
      <Loaded query={q}>{({ t, history, bills, moveOuts, reservations }) => {
        const balanceOf = (tid) => bills.filter((b) => b.tenancy_id === tid).reduce((s, b) => s + billBalance(b), 0)
        const openMove = t && moveOuts.find((m) => m.tenancy_id === t.id && ['pending', 'approved'].includes(m.status))
        const lastMove = t && !openMove && moveOuts.find((m) => m.tenancy_id === t.id)
        const future = reservations.find(isOpen)
        const previous = history.filter((h) => h.status !== 'active')
        return (
          <div className="space-y-6">
            {!t ? <NoRoom what="Your assigned room" /> : (
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="card p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">Current room · Room {t.room.room_number}</h2><StatusBadge status={t.status} /></div>
                  <dl className="mt-3 divide-y divide-slate-100">
                    <Row label="Boarding house">{t.property.name}</Row>
                    <Row label="Room type">{ROOM_TYPES[t.room.room_type]}</Row>
                    <Row label="Monthly rent">{formatPeso(t.monthly_rent)}</Row>
                    <Row label="Move-in date">{formatDate(t.start_date)}</Row>
                    <Row label="Outstanding balance"><span className={balanceOf(t.id) ? 'font-bold text-amber-700' : ''}>{formatPeso(balanceOf(t.id))}</span></Row>
                  </dl>
                  <div className="mt-5 flex flex-wrap gap-2">
                    <Link to="/tenant/payments" className="btn btn-primary btn-sm">View payments</Link>
                    <Link to="/tenant/maintenance" className="btn btn-secondary btn-sm">Report a concern</Link>
                    {!openMove && <button className="btn btn-secondary btn-sm" onClick={() => setOpen(true)}><DoorOpen className="size-4" /> Request move-out</button>}
                  </div>
                </div>
                <div className="card p-6">
                  <h2 className="text-lg font-bold">{t.property.name}</h2>
                  <p className="mt-2 flex gap-2 text-sm text-slate-600"><MapPin className="size-5 shrink-0 text-brand-700" />{t.property.address}</p>
                  <h3 className="mt-5 mb-2 text-sm font-bold">Landlord contact</h3>
                  <LandlordContact contact={t.landlord_contact} />
                  <Link to={`/tenant/properties/${t.property_id}`} className="btn btn-ghost mt-2 w-full">House rules and amenities</Link>
                </div>
              </div>
            )}

            {(openMove || lastMove) && (() => {
              const m = openMove || lastMove
              return (
                <section className="card p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 font-bold"><DoorOpen className="size-5 text-brand-700" /> Move-out request</h2><StatusBadge status={m.status} /></div>
                  <dl className="mt-3 divide-y divide-slate-100">
                    <Row label="Requested date">{formatDate(m.requested_move_out_date)}</Row>
                    <Row label="Reason">{m.reason}</Row>
                    {m.remarks && <Row label="Your remarks">{m.remarks}</Row>}
                  </dl>
                  {m.landlord_remarks && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm"><b>Landlord:</b> {m.landlord_remarks}</p>}
                  {m.status === 'pending' && <p className="mt-3 text-sm text-slate-600">Waiting for your landlord to review the date.</p>}
                  {m.status === 'approved' && <p className="mt-3 rounded-xl bg-brand-50 p-3 text-sm text-brand-900">Approved. Your room stays active until your landlord confirms the actual move-out.</p>}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {openMove && <button className="btn btn-ghost btn-sm !text-red-600" disabled={busy === m.id} onClick={() => cancelMoveOut(m)}>{busy === m.id && <Spinner className="size-4" />}Cancel request</button>}
                    {!openMove && <button className="btn btn-secondary btn-sm" onClick={() => setOpen(true)}>Submit a new request</button>}
                  </div>
                </section>
              )
            })()}

            {future && (
              <section className="card flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="flex flex-wrap items-center gap-2 font-bold"><ArrowRightLeft className="size-5 text-brand-700" /> Future reservation <StatusBadge status={future.status} /></h2>
                  <p className="mt-1 text-sm text-slate-600">{future.property.name} · Room {future.room.room_number} · Move-in {formatDate(future.move_in_date)}</p>
                </div>
                <Link to="/tenant/reservations" className="btn btn-secondary btn-sm">View reservation</Link>
              </section>
            )}

            <section>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold tracking-wide text-slate-500 uppercase"><History className="size-4" /> Previous tenancies</h2>
              {previous.length === 0 ? <p className="card p-5 text-sm text-slate-500">No previous tenancies yet.</p> : (
                <ul className="space-y-3">{previous.map((h) => (
                  <li key={h.id} className="card flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{h.property.name}</p><StatusBadge status={h.status} /></div>
                      <p className="text-sm text-slate-500">Room {h.room.room_number} · {formatPeso(h.monthly_rent)}/mo · {formatDate(h.start_date)} – {h.end_date ? formatDate(h.end_date) : '—'}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      {balanceOf(h.id) > 0 ? <Badge tone="amber">Balance {formatPeso(balanceOf(h.id))}</Badge> : <Badge tone="green">Settled</Badge>}
                      <Link to="/tenant/payments" className="btn btn-ghost btn-sm">Records</Link>
                    </div>
                  </li>))}
                </ul>
              )}
            </section>

            <Modal open={open && !!t} onClose={() => setOpen(false)} title="Request move-out">
              {t && <MoveOutForm tenancy={t} onDone={() => { setOpen(false); q.reload({ silent: true }) }} />}
            </Modal>
          </div>
        )
      }}</Loaded>
    </>
  )
}

function PaymentForm({ bill, onDone }) {
  const { toast } = useUI()
  const { busy, run } = useAction(toast)
  const max = billBalance(bill) - pendingOf(bill)
  const [f, setF] = useState({ amount: String(max), method: 'gcash', reference_no: '', file: null })
  const [errors, setErrors] = useState({})
  const submit = async (e) => {
    e.preventDefault()
    const x = {}
    const amt = Number(f.amount)
    if (!(amt > 0)) x.amount = 'Enter an amount greater than zero.'
    else if (amt > max) x.amount = `Maximum is ${formatPeso(max)}.`
    if (f.method !== 'cash') {
      if (!f.reference_no.trim()) x.reference_no = 'Enter the reference number from your receipt.'
      if (!f.file) x.file = 'Attach a screenshot or photo of your receipt.'
    }
    setErrors(x)
    if (Object.keys(x).length) return
    if (await run('pay', () => api.submitPayment({ bill_id: bill.id, ...f, amount: amt }), 'Payment submitted for verification.')) onDone()
  }
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <p className="rounded-xl bg-brand-50 p-4 text-sm">Pay your landlord directly first, then record it here. <b>Never share PINs, passwords or card details.</b></p>
      <Field label="Amount paid (₱)" htmlFor="pay-amt" error={errors.amount} hint={`Remaining: ${formatPeso(max)}. Partial payments are allowed.`}>
        <input id="pay-amt" type="number" inputMode="decimal" min="1" step="0.01" max={max} className="input" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
      </Field>
      <Field label="Payment method" htmlFor="pay-m">
        <select id="pay-m" className="input" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>
          {Object.entries(PAYMENT_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Field>
      <Field label={f.method === 'cash' ? 'Receipt number (optional)' : 'Reference number'} htmlFor="pay-ref" error={errors.reference_no}>
        <input id="pay-ref" className="input" maxLength={60} value={f.reference_no} onChange={(e) => setF({ ...f, reference_no: e.target.value })} />
      </Field>
      <Field label={f.method === 'cash' ? 'Proof of payment (optional)' : 'Proof of payment'} error={errors.file}>
        <FileInput id="pay-file" file={f.file} onChange={(file) => setF({ ...f, file })} label="Upload receipt" />
      </Field>
      <button className="btn btn-primary w-full" disabled={busy === 'pay'}>{busy === 'pay' ? <Spinner className="size-4 !text-white" /> : <Upload className="size-4" />}Submit payment</button>
    </form>
  )
}

export function TenantPayments() {
  const q = useAsync(() => api.myBills(), [])
  const [tab, setTab] = useState('bills')
  const [paying, setPaying] = useState(null)
  return (
    <>
      <PageHeader title="Rental Payments" subtitle="Only payments verified by your landlord reduce your balance." />
      <Loaded query={q}>{(bills) => {
        if (bills.length === 0) return <EmptyState icon={Wallet} title="No rent bills yet" message="Bills appear here once your landlord creates them for your room." action={FindCta} />
        const payments = allPayments(bills)
        return (
          <>
            <Tabs value={tab} onChange={setTab} tabs={[{ value: 'bills', label: 'Bills', count: bills.length }, { value: 'history', label: 'Payment history', count: payments.length }]} />
            {tab === 'bills' ? (
              <ul className="space-y-4">{bills.map((b) => {
                const balance = billBalance(b), pending = pendingOf(b)
                return (
                  <li key={b.id} className="card p-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2"><h2 className="font-bold">{formatMonth(b.billing_month)}</h2><StatusBadge status={billStatus(b)} /></div>
                        <p className="mt-1 text-sm text-slate-500">{b.property.name} · Due {formatDate(b.due_date)}</p>
                        {b.notes && <p className="mt-1 text-sm text-slate-600">{b.notes}</p>}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                        {[['Amount', b.amount], ['Paid', b.amount_paid], ['Balance', balance]].map(([l, v]) => <div key={l}><p className="text-xs text-slate-500">{l}</p><p className="font-bold">{formatPeso(v)}</p></div>)}
                        {balance - pending > 0 && <button className="btn btn-primary btn-sm" onClick={() => setPaying(b)}>Submit payment</button>}
                      </div>
                    </div>
                    {pending > 0 && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{formatPeso(pending)} is awaiting verification.</p>}
                  </li>)
              })}</ul>
            ) : payments.length === 0 ? <EmptyState icon={Wallet} title="No payments yet" /> : (
              <ul className="space-y-3">{payments.map((p) => (
                <li key={p.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2"><span className="font-bold">{formatPeso(p.amount)}</span><StatusBadge status={p.status} kind="payment" /></div>
                    <p className="mt-1 text-sm text-slate-500">{formatMonth(p.billing_month)} · {PAYMENT_METHODS[p.method]}{p.reference_no ? ` · Ref ${p.reference_no}` : ''}</p>
                    <p className="text-xs text-slate-400">{formatDateTime(p.created_at)}</p>
                    {p.remarks && <p className="mt-1 text-sm text-slate-600">Remarks: {p.remarks}</p>}
                  </div>
                  <PrivateImageButton bucket="payment-proofs" path={p.proof_path} label="View proof" />
                </li>))}
              </ul>
            )}
            <Modal open={!!paying} onClose={() => setPaying(null)} title={paying ? `Pay ${formatMonth(paying.billing_month)}` : ''}>
              {paying && <PaymentForm bill={paying} onDone={() => { setPaying(null); q.reload({ silent: true }) }} />}
            </Modal>
          </>
        )
      }}</Loaded>
    </>
  )
}

function MaintenanceForm({ onDone }) {
  const { toast } = useUI()
  const { busy, run } = useAction(toast)
  const [f, setF] = useState({ category: 'water', description: '', file: null })
  const [error, setError] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    if (f.description.trim().length < 10) return setError('Describe the concern in at least 10 characters.')
    setError('')
    if (await run('m', () => api.createMaintenance(f), 'Request sent to your landlord.')) onDone()
  }
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Category" htmlFor="m-cat">
        <select id="m-cat" className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
          {Object.entries(MAINTENANCE_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Field>
      <Field label="Description" htmlFor="m-desc" error={error}>
        <textarea id="m-desc" className="input min-h-28" maxLength={2000} placeholder="What's wrong, and where?" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
      </Field>
      <Field label="Photo (optional)"><FileInput id="m-file" file={f.file} onChange={(file) => setF({ ...f, file })} /></Field>
      <button className="btn btn-primary w-full" disabled={busy === 'm'}>{busy === 'm' && <Spinner className="size-4 !text-white" />}Submit request</button>
    </form>
  )
}

export function TenantMaintenance() {
  const q = useAsync(async () => {
    const [tenancy, list] = await Promise.all([api.myTenancy(), api.myMaintenance()])
    return { tenancy, list }
  }, [])
  const [open, setOpen] = useState(false)
  return (
    <>
      <PageHeader title="Maintenance Requests" subtitle="Report concerns and follow their progress."
        actions={q.data?.tenancy && <button className="btn btn-primary" onClick={() => setOpen(true)}><Plus className="size-4" /> New request</button>} />
      <Loaded query={q}>{({ tenancy, list }) => (
        <div className="space-y-4">
          {!tenancy && <NoRoom what="Maintenance reporting" />}
          {tenancy && list.length === 0 && <EmptyState icon={Wrench} title="No requests yet" message="Something not working? Let your landlord know." action={<button className="btn btn-primary" onClick={() => setOpen(true)}>New request</button>} />}
          {list.map((m) => (
            <article key={m.id} className="card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">{MAINTENANCE_CATEGORIES[m.category]}</h2><StatusBadge status={m.status} /></div>
              <p className="mt-1 text-xs text-slate-500">{m.property.name} · Room {m.room.room_number} · {formatDateTime(m.created_at)}</p>
              <p className="mt-3 text-sm text-slate-700">{m.description}</p>
              {m.landlord_remarks && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm"><b>Landlord:</b> {m.landlord_remarks}</p>}
              {m.photo_path && <div className="mt-3"><PrivateImageButton bucket="maintenance-photos" path={m.photo_path} /></div>}
            </article>
          ))}
        </div>
      )}</Loaded>
      <Modal open={open} onClose={() => setOpen(false)} title="New maintenance request">
        <MaintenanceForm onDone={() => { setOpen(false); q.reload({ silent: true }) }} />
      </Modal>
    </>
  )
}
