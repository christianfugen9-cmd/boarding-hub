import { Link } from 'react-router-dom'
import { MapPin, ArrowRight } from 'lucide-react'
import { Badge, Img } from './ui'
import { formatPeso } from '../lib/format'
import { ROOM_TYPES } from '../lib/constants'

export function PropertyCard({ property: p, base = '' }) {
  return (
    <article className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
      <Link to={`${base}/properties/${p.id}`} className="relative block overflow-hidden" tabIndex={-1} aria-hidden>
        <Img src={p.cover_url} alt="" className="aspect-[4/3] w-full transition duration-300 group-hover:scale-[1.03]" />
        <span className="absolute top-3 left-3">
          <Badge tone={p.available_spaces > 0 ? 'green' : 'slate'} className="shadow-sm">
            {p.available_spaces > 0 ? `${p.available_spaces} space${p.available_spaces > 1 ? 's' : ''} available` : 'Fully booked'}
          </Badge>
        </span>
        {p.is_demo && <span className="absolute top-3 right-3"><Badge tone="slate" className="bg-white/90">Demo listing</Badge></span>}
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-base font-bold leading-snug">{p.name}</h3>
        <p className="mt-1 flex items-start gap-1.5 text-sm text-slate-500"><MapPin className="mt-0.5 size-4 shrink-0" /><span className="line-clamp-1">{p.address}</span></p>
        <p className="mt-2 text-xs font-medium text-slate-500">{p.room_types.map((t) => ROOM_TYPES[t]).join(' · ') || 'Rooms coming soon'}</p>
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {p.amenities.slice(0, 3).map((a) => <li key={a} className="rounded-lg bg-slate-100 px-2 py-1 text-xs text-slate-600">{a}</li>)}
          {p.amenities.length > 3 && <li className="rounded-lg bg-slate-100 px-2 py-1 text-xs text-slate-600">+{p.amenities.length - 3}</li>}
        </ul>
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <p className="leading-tight">
            {p.min_rent != null ? (<><span className="text-xs text-slate-500">From</span><br /><span className="text-xl font-extrabold text-brand-800">{formatPeso(p.min_rent)}</span><span className="text-sm text-slate-500">/mo</span></>) : <span className="text-sm text-slate-500">Price on request</span>}
          </p>
          <Link to={`${base}/properties/${p.id}`} className="btn btn-primary btn-sm">View Details <ArrowRight className="size-4" /></Link>
        </div>
      </div>
    </article>
  )
}
