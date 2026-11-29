import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Search, MapPin, Wallet, BedDouble, Building2, DoorOpen, CalendarCheck, KeyRound, Check, ChevronDown, ArrowRight, ShieldCheck, ReceiptText, Wrench, Home } from 'lucide-react'
import { api } from '../../services/api'
import { useAsync } from '../../hooks/useAsync'
import { PropertyCard } from '../../components/PropertyCard'
import { SkeletonCards, ErrorState, EmptyState, Img } from '../../components/ui'
import { CITIES, ROOM_TYPES } from '../../lib/constants'
import { sortProperties } from '../../services/shape'

const HERO = 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1400&q=75'
const LANDLORD_IMG = 'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=1200&q=70'

const STEPS = [
  [Search, 'Find a boarding house', 'Search by location, budget and room type. No account needed to browse.'],
  [DoorOpen, 'Choose an available room', 'Compare prices, capacity, amenities and house rules.'],
  [CalendarCheck, 'Request a reservation', 'Pick a move-in date and send your request to the landlord.'],
  [KeyRound, 'Move in and manage your stay', 'Track rent, upload payment proof and report concerns.'],
]

const FAQS = [
  ['Is Boarding Hub free for students?', 'Yes. Browsing, reserving rooms, monitoring rent and sending maintenance requests are free for tenants.'],
  ['Do I pay rent through the app?', 'No. You pay your landlord directly (cash, GCash, Maya or bank transfer), then submit the reference and proof so your landlord can verify it. We never ask for PINs, passwords or card details.'],
  ['What happens after I request a reservation?', 'The landlord reviews your request. Once approved, a space is held for you until move-in is confirmed or the reservation is cancelled.'],
  ['Can I install Boarding Hub on my phone?', 'Yes. Use the Install App button or your browser’s “Add to Home Screen” option. Reservations, payments and uploads still need an internet connection.'],
  ['How are listings reviewed?', 'New listings are reviewed by a platform administrator before they appear publicly, and inappropriate ones can be unpublished.'],
]

const PLANS = [
  { name: 'Tenant', price: 'Free', note: 'For students and renters', features: ['Browse and filter boarding houses', 'Reserve rooms', 'Monitor rental payments', 'Submit maintenance requests'], cta: ['/register', 'Create tenant account'] },
  { name: 'Landlord Basic', price: 'Free', note: 'Get started', features: ['One property', 'Up to five rooms', 'Basic management features'], cta: ['/register?role=landlord', 'List your property'] },
  { name: 'Landlord Premium', price: '₱199', per: '/month', note: 'Proposed plan', featured: true, features: ['Multiple properties', 'Additional rooms', 'Rental reports', 'Enhanced management features'] },
]

function SearchBar() {
  const navigate = useNavigate()
  const [f, setF] = useState({ city: '', maxBudget: '', roomType: '' })
  const submit = (e) => {
    e.preventDefault()
    navigate(`/find?${new URLSearchParams(Object.entries(f).filter(([, v]) => v))}`)
  }
  const field = (id, Icon, label, children) => (
    <div className="flex items-center gap-3 rounded-xl px-3 py-2 focus-within:bg-slate-50">
      <Icon className="size-5 shrink-0 text-brand-700" />
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="block text-xs font-semibold text-slate-500">{label}</label>
        {children}
      </div>
    </div>
  )
  const cls = 'w-full bg-transparent py-1 text-sm font-medium outline-none'
  return (
    <form onSubmit={submit} className="card grid gap-1 p-2 shadow-xl shadow-slate-900/5 md:grid-cols-[1fr_1fr_1fr_auto] md:items-center" aria-label="Search boarding houses">
      {field('s-city', MapPin, 'Location', (
        <select id="s-city" className={cls} value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })}>
          <option value="">Any location</option>
          {CITIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      ))}
      {field('s-budget', Wallet, 'Monthly budget', (
        <select id="s-budget" className={cls} value={f.maxBudget} onChange={(e) => setF({ ...f, maxBudget: e.target.value })}>
          <option value="">Any budget</option>
          {[2000, 3000, 4000, 5000, 8000].map((b) => <option key={b} value={b}>Up to ₱{b.toLocaleString()}</option>)}
        </select>
      ))}
      {field('s-type', BedDouble, 'Room type', (
        <select id="s-type" className={cls} value={f.roomType} onChange={(e) => setF({ ...f, roomType: e.target.value })}>
          <option value="">Any type</option>
          {Object.entries(ROOM_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      ))}
      <button className="btn btn-primary h-full md:px-6"><Search className="size-4" /> Search</button>
    </form>
  )
}

const SectionHead = ({ eyebrow, title, text }) => (
  <div className="max-w-2xl">
    <p className="text-sm font-bold text-brand-700">{eyebrow}</p>
    <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h2>
    {text && <p className="mt-3 text-slate-600">{text}</p>}
  </div>
)

export default function Landing() {
  const { data, loading, error, reload } = useAsync(() => api.listProperties(), [])
  const { hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash, loading])
  const featured = sortProperties(data || [], 'newest').slice(0, 6)

  return (
    <>
      <section className="bg-white">
        <div className="container-page grid items-center gap-10 pt-10 pb-8 lg:grid-cols-2 lg:pt-16">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-800"><Home className="size-3.5" /> Boarding houses in Dipolog &amp; Dapitan</span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-balance sm:text-5xl xl:text-6xl">Find your next home <span className="text-brand-700">away from home.</span></h1>
            <p className="mt-5 max-w-xl text-lg text-slate-600">Discover affordable boarding houses, find available rooms, and manage your stay—all in one place.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/find" className="btn btn-primary">Find a Room <ArrowRight className="size-4" /></Link>
              <Link to="/register?role=landlord" className="btn btn-secondary"><Building2 className="size-4" /> List your property</Link>
            </div>
          </div>
          <div className="relative">
            <Img src={HERO} alt="A bright, modern house with a warm exterior" className="aspect-[4/3] w-full rounded-3xl shadow-xl" />
            <div className="card absolute bottom-4 left-4 flex items-center gap-3 p-3.5 pr-5 shadow-lg">
              <div className="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-700"><ShieldCheck className="size-5" /></div>
              <p className="text-sm leading-tight"><b>Reviewed listings</b><br /><span className="text-slate-500">Approved before publishing</span></p>
            </div>
          </div>
        </div>
        <div className="container-page pb-12"><SearchBar /></div>
      </section>

      <section className="container-page pt-16" aria-labelledby="featured">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <SectionHead eyebrow="Featured" title="Featured boarding houses" text="Real-time availability based on current rooms and reservations." />
          <Link to="/find" className="btn btn-secondary btn-sm self-start sm:self-auto">View all <ArrowRight className="size-4" /></Link>
        </div>
        <div className="mt-8">
          {loading ? <SkeletonCards /> : error ? <ErrorState message={error} onRetry={reload} /> : featured.length === 0 ? (
            <EmptyState icon={Building2} title="No listings yet" message="Published boarding houses will appear here." action={<Link to="/register?role=landlord" className="btn btn-primary">List the first property</Link>} />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{featured.map((p) => <PropertyCard key={p.id} property={p} />)}</div>
          )}
        </div>
      </section>

      <section id="how-it-works" className="container-page pt-24">
        <SectionHead eyebrow="How It Works" title="From searching to settling in" />
        <ol className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([Icon, title, text], i) => (
            <li key={title} className="card p-6">
              <div className="flex items-center justify-between">
                <div className="grid size-12 place-items-center rounded-2xl bg-brand-700 text-white"><Icon className="size-6" /></div>
                <span className="text-4xl font-extrabold text-slate-200">{i + 1}</span>
              </div>
              <h3 className="mt-5 font-bold">{title}</h3>
              <p className="mt-2 text-sm text-slate-600">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="landlords" className="container-page pt-24">
        <div className="grid overflow-hidden rounded-3xl bg-brand-900 text-white lg:grid-cols-2">
          <div className="p-8 sm:p-12">
            <p className="text-sm font-bold text-brand-200">For Landlords</p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Manage your boarding house without the notebooks</h2>
            <ul className="mt-6 space-y-4">
              {[[Building2, 'List properties and rooms with live availability'], [CalendarCheck, 'Approve reservations and confirm move-ins'], [ReceiptText, 'Create monthly bills and verify payments'], [Wrench, 'Track and respond to maintenance requests']].map(([Icon, t]) => (
                <li key={t} className="flex items-center gap-3 text-sm text-brand-100"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10"><Icon className="size-4.5" /></span>{t}</li>
              ))}
            </ul>
            <Link to="/register?role=landlord" className="btn mt-8 bg-white text-brand-900 hover:bg-brand-50">Register as a landlord <ArrowRight className="size-4" /></Link>
          </div>
          <Img src={LANDLORD_IMG} alt="A well-maintained residential property" className="h-64 w-full lg:h-full" />
        </div>
      </section>

      <section id="pricing" className="container-page pt-24">
        <SectionHead eyebrow="Pricing" title="Simple plans" text="Proposed pricing for our school pitch. No subscription payments are collected, and every feature in this prototype can be tried for free." />
        <div className="mt-8 grid gap-5 lg:grid-cols-3">
          {PLANS.map((p) => (
            <div key={p.name} className={`card flex flex-col p-7 ${p.featured ? 'border-brand-600 ring-1 ring-brand-600' : ''}`}>
              <div className="flex items-center justify-between gap-2"><h3 className="font-bold">{p.name}</h3><span className="text-xs font-semibold text-brand-700">{p.note}</span></div>
              <p className="mt-4"><span className="text-4xl font-extrabold">{p.price}</span>{p.per && <span className="text-slate-500">{p.per}</span>}</p>
              <ul className="mt-6 flex-1 space-y-3">{p.features.map((f) => <li key={f} className="flex gap-2.5 text-sm text-slate-700"><Check className="size-5 shrink-0 text-brand-600" />{f}</li>)}</ul>
              {p.cta ? <Link to={p.cta[0]} className="btn btn-secondary mt-7">{p.cta[1]}</Link>
                : <p className="mt-7 rounded-xl bg-slate-50 px-4 py-3 text-center text-sm text-slate-500">Coming after the prototype — not for sale</p>}
            </div>
          ))}
        </div>
      </section>

      <section id="faq" className="container-page pt-24">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr]">
          <SectionHead eyebrow="FAQ" title="Questions, answered" text="Everything you need to know before you start." />
          <div className="space-y-3">
            {FAQS.map(([q, a]) => (
              <details key={q} className="card group p-0">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 text-sm font-semibold [&::-webkit-details-marker]:hidden">{q}<ChevronDown className="size-5 shrink-0 text-slate-400 transition group-open:rotate-180" /></summary>
                <p className="px-5 pb-5 text-sm text-slate-600">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
