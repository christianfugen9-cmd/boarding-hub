import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, MapPin, Phone, Mail, Check, Users, Building2, ScrollText, CalendarCheck } from 'lucide-react'
import { api } from '../../services/api'
import { useAsync } from '../../hooks/useAsync'
import { useAuth } from '../../context/AuthContext'
import { useUI } from '../../context/UIContext'
import { Badge, Img, PageLoader, ErrorState, EmptyState, Modal, Field, Spinner, StatusBadge } from '../../components/ui'
import { ROOM_TYPES } from '../../lib/constants'
import { formatPeso, todayManila } from '../../lib/format'
import { isPHMobile, normalizePHMobile } from '../../lib/validation'

function ReserveForm({ property, room, onDone }) {
  const { profile } = useAuth()
  const { toast } = useUI()
  const navigate = useNavigate()
  const [form, setForm] = useState({ move_in_date: '', contact_phone: profile?.phone || '', message: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!form.move_in_date) errs.move_in_date = 'Choose your intended move-in date.'
    else if (form.move_in_date < todayManila()) errs.move_in_date = 'Date cannot be in the past.'
    if (!isPHMobile(form.contact_phone)) errs.contact_phone = 'Enter a valid PH mobile number, e.g. 09171234567.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    try {
      await api.createReservation({ room_id: room.id, ...form, contact_phone: normalizePHMobile(form.contact_phone) })
      toast('Reservation request sent to the landlord.')
      onDone()
      navigate('/tenant/reservations')
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="rounded-xl bg-brand-50 p-4 text-sm">
        <p className="font-semibold">{property.name} · Room {room.room_number}</p>
        <p className="text-slate-600">{ROOM_TYPES[room.room_type]} · {formatPeso(room.monthly_rent)}/month</p>
      </div>
      <Field label="Intended move-in date" htmlFor="r-date" error={errors.move_in_date}>
        <input id="r-date" type="date" className="input" min={todayManila()} value={form.move_in_date} onChange={set('move_in_date')} />
      </Field>
      <Field label="Contact mobile number" htmlFor="r-phone" error={errors.contact_phone}>
        <input id="r-phone" type="tel" inputMode="tel" className="input" placeholder="09171234567" value={form.contact_phone} onChange={set('contact_phone')} />
      </Field>
      <Field label="Message to landlord (optional)" htmlFor="r-msg">
        <textarea id="r-msg" className="input min-h-24" maxLength={1000} value={form.message} onChange={set('message')} placeholder="Introduce yourself or ask a question" />
      </Field>
      <button className="btn btn-primary w-full" disabled={busy}>{busy ? <Spinner className="size-4 !text-white" /> : <CalendarCheck className="size-4" />} Send reservation request</button>
      <p className="text-center text-xs text-slate-500">No payment is collected. The landlord will review your request.</p>
    </form>
  )
}

export default function PropertyDetails({ embedded = false }) {
  const { id } = useParams()
  const { profile } = useAuth()
  const location = useLocation()
  const { data: p, loading, error, reload } = useAsync(() => api.getProperty(id), [id])
  const [active, setActive] = useState(0)
  const [selected, setSelected] = useState(null)
  const findPath = embedded ? '/tenant/find' : '/find'

  if (loading) return <PageLoader label="Loading property…" />
  const wrap = embedded ? '' : 'container-page pt-6'
  if (error) return <div className={wrap || 'p-0'}><ErrorState message={error} onRetry={reload} /></div>
  if (!p) return <div className={wrap}><EmptyState icon={Building2} title="Property not found" message="This listing may have been removed or is not published." action={<Link to={findPath} className="btn btn-primary">Browse listings</Link>} /></div>

  const canReserve = p.status === 'published'
  const reserveButton = (room) => {
    if (!canReserve) return null
    if (room.available < 1) return <button className="btn btn-secondary btn-sm" disabled>Fully booked</button>
    if (!profile) return <Link to="/login" state={{ from: location.pathname.replace(/^\/properties/, '/tenant/properties') }} className="btn btn-primary btn-sm">Log in to reserve</Link>
    if (profile.role !== 'tenant') return <span className="text-xs text-slate-500">Tenant accounts can reserve</span>
    return <button className="btn btn-primary btn-sm" onClick={() => setSelected(room)}>Reserve</button>
  }

  return (
    <div className={wrap}>
      <Link to={findPath} className="mb-4 inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-brand-700"><ArrowLeft className="size-4" /> Back to listings</Link>
      {p.status !== 'published' && <div className="mb-4 flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Preview — this listing is not public. <StatusBadge status={p.status} kind="property" /></div>}

      <div className="grid gap-3 md:grid-cols-[2.4fr_1fr]">
        <Img key={p.images[active]?.url} src={p.images[active]?.url} alt={`${p.name} photo ${active + 1}`} className="aspect-[16/10] w-full rounded-2xl" />
        {p.images.length > 1 && (
          <div className="flex gap-3 overflow-x-auto md:grid md:content-start md:overflow-visible">
            {p.images.slice(0, 6).map((im, i) => (
              <button key={im.id} onClick={() => setActive(i)} aria-label={`Show photo ${i + 1}`} aria-pressed={active === i}
                className={`w-28 shrink-0 overflow-hidden rounded-xl ring-2 md:w-full ${active === i ? 'ring-brand-600' : 'ring-transparent'}`}>
                <Img src={im.url} alt="" className="aspect-[16/9] w-full" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-8">
          <header>
            <div className="flex flex-wrap gap-2">
              <Badge tone={p.available_spaces ? 'green' : 'slate'}>{p.available_spaces ? `${p.available_spaces} spaces available` : 'Fully booked'}</Badge>
              <Badge>{p.city}</Badge>
              {p.is_demo && <Badge tone="amber">Fictional demo listing</Badge>}
            </div>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">{p.name}</h1>
            <p className="mt-2 flex items-start gap-2 text-slate-600"><MapPin className="mt-0.5 size-5 shrink-0 text-brand-700" />{p.address}</p>
            {p.description && <p className="mt-4 leading-relaxed whitespace-pre-line text-slate-700">{p.description}</p>}
          </header>

          <section aria-labelledby="rooms-h">
            <h2 id="rooms-h" className="text-lg font-bold">Rooms and availability</h2>
            {p.rooms.length === 0 ? <p className="mt-3 text-sm text-slate-500">No rooms have been listed yet.</p> : (
              <ul className="mt-4 space-y-3">
                {p.rooms.map((r) => (
                  <li key={r.id} className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="font-semibold">Room {r.room_number} · {ROOM_TYPES[r.room_type]}</p>
                      {r.description && <p className="mt-0.5 text-sm text-slate-500">{r.description}</p>}
                      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
                        <span className="inline-flex items-center gap-1.5"><Users className="size-4" /> Capacity {r.capacity}</span>
                        <Badge tone={r.available ? 'green' : 'slate'}>{r.available} of {r.capacity} available</Badge>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-2">
                      <p><span className="text-xl font-extrabold text-brand-800">{formatPeso(r.monthly_rent)}</span><span className="text-sm text-slate-500">/mo</span></p>
                      {reserveButton(r)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {p.amenities.length > 0 && (
            <section>
              <h2 className="text-lg font-bold">Amenities</h2>
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {p.amenities.map((a) => <li key={a} className="flex items-center gap-2 text-sm text-slate-700"><Check className="size-4 shrink-0 text-brand-600" />{a}</li>)}
              </ul>
            </section>
          )}
          {p.house_rules && (
            <section>
              <h2 className="flex items-center gap-2 text-lg font-bold"><ScrollText className="size-5 text-brand-700" /> House rules</h2>
              <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm text-slate-700">{p.house_rules.split('\n').filter(Boolean).map((r, i) => <li key={i}>{r}</li>)}</ul>
            </section>
          )}
        </div>

        <aside>
          <div className="card sticky top-24 p-6">
            {p.min_rent != null && <p><span className="text-sm text-slate-500">Monthly rent</span><br /><span className="text-3xl font-extrabold text-brand-800">{formatPeso(p.min_rent)}</span>{p.max_rent > p.min_rent && <span className="text-lg font-bold text-slate-500"> – {formatPeso(p.max_rent)}</span>}</p>}
            {canReserve && p.available_spaces > 0 && <a href="#rooms-h" onClick={(e) => { e.preventDefault(); document.getElementById('rooms-h')?.scrollIntoView() }} className="btn btn-primary mt-5 w-full">Choose a room to reserve</a>}
            <hr className="my-5 border-slate-100" />
            <h2 className="text-sm font-bold">Contact the landlord</h2>
            <div className="mt-3 space-y-2">
              {p.contact_phone && <a href={`tel:${p.contact_phone}`} className="btn btn-secondary w-full justify-start"><Phone className="size-4" />{p.contact_phone}</a>}
              {p.contact_email && <a href={`mailto:${p.contact_email}`} className="btn btn-secondary w-full justify-start"><Mail className="size-4" /><span className="truncate">{p.contact_email}</span></a>}
              {!p.contact_phone && !p.contact_email && <p className="text-sm text-slate-500">No public contact provided.</p>}
            </div>
          </div>
        </aside>
      </div>

      <Modal open={!!selected} onClose={() => setSelected(null)} title="Request a reservation">
        {selected && <ReserveForm property={p} room={selected} onDone={() => setSelected(null)} />}
      </Modal>
    </div>
  )
}
