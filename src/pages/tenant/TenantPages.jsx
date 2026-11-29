import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, CalendarCheck, BedDouble, Wallet, CalendarClock, Banknote, Wrench, Plus, MapPin, Phone, Mail, Upload } from 'lucide-react'
import { api } from '../../services/api'
import { useAsync, useAction } from '../../hooks/useAsync'
import { useAuth } from '../../context/AuthContext'
import { useUI } from '../../context/UIContext'
import { PageHeader, StatCard, EmptyState, StatusBadge, Modal, Field, Spinner, Tabs } from '../../components/ui'
import { Loaded, FileInput, PrivateImageButton, Row } from '../../components/shared'
import { billBalance, billStatus, formatDate, formatMonth, formatPeso, formatDateTime } from '../../lib/format'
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

export function MyReservations() {
  const q = useAsync(() => api.myReservations(), [])
  const { confirm, toast } = useUI()
  const { busy, run } = useAction(toast)
  const cancel = async (r) => {
    const { ok } = await confirm({ title: 'Cancel reservation?', message: `Your request for Room ${r.room.room_number} at ${r.property.name} will be cancelled${r.status === 'approved' ? ' and your held space released' : ''}.`, confirmText: 'Cancel reservation', cancelText: 'Keep it', tone: 'danger' })
    if (ok && (await run(r.id, () => api.cancelReservation(r.id), 'Reservation cancelled.'))) q.reload({ silent: true })
  }
  return (
    <>
      <PageHeader title="My Reservations" subtitle="Track the status of your room requests." actions={FindCta} />
      <Loaded query={q}>{(list) => list.length === 0 ? (
        <EmptyState icon={CalendarCheck} title="No reservations yet" message="Find a room and send your first reservation request." action={FindCta} />
      ) : (
        <ul className="space-y-4">{list.map((r) => (
          <li key={r.id} className="card p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2"><h2 className="font-bold">{r.property.name}</h2><StatusBadge status={r.status} /></div>
                <p className="mt-1 text-sm text-slate-600">Room {r.room.room_number} · {ROOM_TYPES[r.room.room_type]} · {formatPeso(r.room.monthly_rent)}/mo</p>
                <p className="mt-1 text-sm text-slate-500">Move-in: <b className="text-slate-700">{formatDate(r.move_in_date)}</b> · Requested {formatDate(r.created_at)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to={`/tenant/properties/${r.property_id}`} className="btn btn-secondary btn-sm">View property</Link>
                {['pending', 'approved'].includes(r.status) && <button className="btn btn-ghost btn-sm !text-red-600" disabled={busy === r.id} onClick={() => cancel(r)}>{busy === r.id && <Spinner className="size-4" />}Cancel</button>}
              </div>
            </div>
            {r.message && <p className="mt-3 text-sm text-slate-600"><b>Your message:</b> {r.message}</p>}
            {r.landlord_remarks && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700"><b>Landlord:</b> {r.landlord_remarks}</p>}
            {r.status === 'approved' && <p className="mt-3 rounded-xl bg-brand-50 p-3 text-sm text-brand-900">A space is held for you. Your landlord will confirm your move-in.</p>}
          </li>))}
        </ul>
      )}</Loaded>
    </>
  )
}

export function MyRoom() {
  const q = useAsync(async () => ({ t: await api.myTenancy() }), [])
  return (
    <>
      <PageHeader title="My Room" />
      <Loaded query={q}>{({ t }) => !t ? <NoRoom what="Your assigned room" /> : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card p-6">
            <div className="flex items-center justify-between"><h2 className="text-lg font-bold">Room {t.room.room_number}</h2><StatusBadge status={t.status} /></div>
            <dl className="mt-3 divide-y divide-slate-100">
              <Row label="Room type">{ROOM_TYPES[t.room.room_type]}</Row>
              <Row label="Capacity">{t.room.capacity} person{t.room.capacity > 1 ? 's' : ''}</Row>
              <Row label="Monthly rent">{formatPeso(t.monthly_rent)}</Row>
              <Row label="Move-in date">{formatDate(t.start_date)}</Row>
            </dl>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link to="/tenant/payments" className="btn btn-primary btn-sm">View payments</Link>
              <Link to="/tenant/maintenance" className="btn btn-secondary btn-sm">Report a concern</Link>
            </div>
          </div>
          <div className="card p-6">
            <h2 className="text-lg font-bold">{t.property.name}</h2>
            <p className="mt-2 flex gap-2 text-sm text-slate-600"><MapPin className="size-5 shrink-0 text-brand-700" />{t.property.address}</p>
            <div className="mt-5 space-y-2">
              {t.property.contact_phone && <a className="btn btn-secondary w-full justify-start" href={`tel:${t.property.contact_phone}`}><Phone className="size-4" />{t.property.contact_phone}</a>}
              {t.property.contact_email && <a className="btn btn-secondary w-full justify-start" href={`mailto:${t.property.contact_email}`}><Mail className="size-4" /><span className="truncate">{t.property.contact_email}</span></a>}
              <Link to={`/tenant/properties/${t.property_id}`} className="btn btn-ghost w-full">House rules and amenities</Link>
            </div>
          </div>
        </div>
      )}</Loaded>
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
