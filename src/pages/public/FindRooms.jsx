import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, SlidersHorizontal, SearchX, X } from 'lucide-react'
import { api } from '../../services/api'
import { useAsync } from '../../hooks/useAsync'
import { PropertyCard } from '../../components/PropertyCard'
import { SkeletonCards, ErrorState, EmptyState, Modal, PageHeader } from '../../components/ui'
import { AMENITIES, CITIES, ROOM_TYPES } from '../../lib/constants'
import { filterProperties, sortProperties } from '../../services/shape'

function Filters({ f, set }) {
  const toggle = (a) => set('amenities', f.amenities.includes(a) ? f.amenities.filter((x) => x !== a) : [...f.amenities, a])
  return (
    <div className="space-y-5">
      <div>
        <label className="label" htmlFor="f-city">Location</label>
        <select id="f-city" className="input" value={f.city} onChange={(e) => set('city', e.target.value)}>
          <option value="">Any location</option>
          {CITIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="f-budget">Max monthly price (₱)</label>
        <input id="f-budget" type="number" min="0" step="100" inputMode="numeric" className="input" placeholder="e.g. 3000" value={f.maxBudget} onChange={(e) => set('maxBudget', e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="f-type">Room type</label>
        <select id="f-type" className="input" value={f.roomType} onChange={(e) => set('roomType', e.target.value)}>
          <option value="">Any type</option>
          {Object.entries(ROOM_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
        <input type="checkbox" className="size-5 accent-brand-700" checked={f.availableOnly} onChange={(e) => set('availableOnly', e.target.checked)} />
        Available rooms only
      </label>
      <fieldset>
        <legend className="label">Amenities</legend>
        <div className="flex flex-wrap gap-2">
          {AMENITIES.map((a) => (
            <button type="button" key={a} aria-pressed={f.amenities.includes(a)} onClick={() => toggle(a)}
              className={`min-h-9 rounded-full border px-3 text-xs font-medium transition ${f.amenities.includes(a) ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-300 bg-white text-slate-600 hover:border-brand-600'}`}>{a}</button>
          ))}
        </div>
      </fieldset>
    </div>
  )
}

/** Used publicly (/find) and inside the tenant dashboard (/tenant/find). */
export default function FindRooms({ embedded = false }) {
  const [params, setParams] = useSearchParams()
  const [showFilters, setShowFilters] = useState(false)
  const { data, loading, error, reload } = useAsync(() => api.listProperties(), [])

  const f = {
    q: params.get('q') || '', city: params.get('city') || '', maxBudget: params.get('maxBudget') || '',
    roomType: params.get('roomType') || '', availableOnly: params.get('availableOnly') === '1',
    amenities: params.get('amenities')?.split(',').filter(Boolean) || [],
  }
  const sort = params.get('sort') || 'newest'
  const set = (k, v) => setParams((p) => {
    const n = new URLSearchParams(p)
    const val = Array.isArray(v) ? v.join(',') : v === true ? '1' : v || ''
    if (val) n.set(k, val); else n.delete(k)
    return n
  }, { replace: true })
  const clear = () => setParams({}, { replace: true })
  const activeCount = [f.city, f.maxBudget, f.roomType, f.availableOnly].filter(Boolean).length + f.amenities.length
  const results = sortProperties(filterProperties(data || [], f), sort)

  return (
    <div className={embedded ? '' : 'container-page pt-8'}>
      <PageHeader title="Find a Room" subtitle="Search published boarding houses in Dipolog City and Dapitan City." />
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-slate-400" />
          <input type="search" className="input pl-11" placeholder="Search by name, barangay or city" aria-label="Search" value={f.q} onChange={(e) => set('q', e.target.value)} />
        </div>
        <div className="flex gap-3">
          <button className="btn btn-secondary flex-1 lg:hidden" onClick={() => setShowFilters(true)}>
            <SlidersHorizontal className="size-4" /> Filters{activeCount > 0 && <span className="grid size-5 place-items-center rounded-full bg-brand-700 text-xs text-white">{activeCount}</span>}
          </button>
          <select className="input flex-1 sm:w-48" aria-label="Sort by" value={sort} onChange={(e) => set('sort', e.target.value === 'newest' ? '' : e.target.value)}>
            <option value="newest">Newest first</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
            <option value="available">Most available</option>
          </select>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[17rem_1fr]">
        <aside className="hidden lg:block">
          <div className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold">Filters</h2>
              {activeCount > 0 && <button className="text-sm font-semibold text-brand-700" onClick={clear}>Clear all</button>}
            </div>
            <Filters f={f} set={set} />
          </div>
        </aside>
        <section aria-live="polite">
          {!loading && !error && (
            <div className="mb-4 flex items-center justify-between text-sm text-slate-500">
              <span>{results.length} boarding house{results.length === 1 ? '' : 's'} found</span>
              {(activeCount > 0 || f.q) && <button className="inline-flex items-center gap-1 font-semibold text-brand-700" onClick={clear}><X className="size-4" /> Reset</button>}
            </div>
          )}
          {loading ? <SkeletonCards /> : error ? <ErrorState message={error} onRetry={reload} /> : results.length === 0 ? (
            <EmptyState icon={SearchX} title="No matching boarding houses" message="Try a higher budget, a different room type, or remove some amenities." action={<button className="btn btn-primary" onClick={clear}>Clear filters</button>} />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {results.map((p) => <PropertyCard key={p.id} property={p} base={embedded ? '/tenant' : ''} />)}
            </div>
          )}
        </section>
      </div>

      <Modal open={showFilters} onClose={() => setShowFilters(false)} title="Filters">
        <Filters f={f} set={set} />
        <div className="mt-6 flex gap-3">
          <button className="btn btn-secondary flex-1" onClick={clear}>Clear all</button>
          <button className="btn btn-primary flex-1" onClick={() => setShowFilters(false)}>Show {results.length} result{results.length === 1 ? '' : 's'}</button>
        </div>
      </Modal>
    </div>
  )
}
