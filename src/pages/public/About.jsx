import { Link } from 'react-router-dom'
import { Compass, HandCoins, ShieldCheck, Smartphone } from 'lucide-react'
import { Img } from '../../components/ui'

const VALUES = [
  [Compass, 'Easier searching', 'One place to compare location, price, room type and real availability.'],
  [HandCoins, 'Affordable by design', 'Free for tenants, with a free starter plan for landlords.'],
  [ShieldCheck, 'Privacy first', 'Tenant records are private and protected by role-based access.'],
  [Smartphone, 'Works everywhere', 'One responsive website that also installs on your phone.'],
]

export default function About() {
  return (
    <div className="container-page pt-12">
      <div className="grid items-center gap-10 lg:grid-cols-2">
        <div>
          <p className="text-sm font-bold text-brand-700">About Us</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Find. Stay. Live Better.</h1>
          <p className="mt-5 text-slate-600">Boarding Hub helps students find available and affordable boarding houses, while giving landlords a simple way to manage rooms, tenants, reservations, rental payments and maintenance requests.</p>
          <p className="mt-4 text-slate-600">It is a Technopreneurship startup prototype built for communities in Dipolog City and Dapitan City. The demo listings, accounts and figures you see are fictional.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/find" className="btn btn-primary">Find a Room</Link>
            <Link to="/register?role=landlord" className="btn btn-secondary">List your property</Link>
          </div>
        </div>
        <Img src="https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=70" alt="A comfortable residential home" className="aspect-[4/3] w-full rounded-3xl shadow-lg" />
      </div>
      <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {VALUES.map(([Icon, t, d]) => (
          <div key={t} className="card p-6">
            <div className="grid size-11 place-items-center rounded-2xl bg-brand-50 text-brand-700"><Icon className="size-5" /></div>
            <h2 className="mt-4 font-bold">{t}</h2>
            <p className="mt-2 text-sm text-slate-600">{d}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
