import { useState } from 'react'
import { formatPeso } from '../lib/format'

/** Single-series monthly bar chart (verified collections). Hover/focus shows exact values; a table is provided for screen readers. */
export function IncomeChart({ data }) {
  const [hover, setHover] = useState(null)
  const max = Math.max(...data.map((d) => d.value), 1)
  const top = Math.ceil(max / 1000) * 1000 || 1000
  return (
    <div>
      <div className="relative flex h-52 items-end gap-2 border-b border-slate-200 pt-6 sm:gap-4" aria-hidden>
        {[0.5, 1].map((t) => (
          <div key={t} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-slate-100" style={{ bottom: `${t * 100}%` }}>
            <span className="absolute -top-2.5 right-0 bg-white pl-1 text-[10px] text-slate-400">{formatPeso(top * t)}</span>
          </div>
        ))}
        {data.map((d, i) => (
          <div key={d.label} className="relative flex h-full flex-1 items-end justify-center" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0}>
            {hover === i && (
              <div className="absolute bottom-full z-10 mb-1 rounded-lg bg-ink px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg" style={{ bottom: `${(d.value / top) * 100}%` }}>
                <b>{formatPeso(d.value)}</b> · {d.full}
              </div>
            )}
            <div className={`w-full max-w-10 rounded-t-[4px] transition-colors ${hover === i ? 'bg-brand-800' : 'bg-brand-700'}`} style={{ height: `${Math.max((d.value / top) * 100, d.value ? 2 : 0)}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-4" aria-hidden>
        {data.map((d) => <span key={d.label} className="flex-1 text-center text-xs text-slate-500">{d.label}</span>)}
      </div>
      <table className="sr-only">
        <caption>Verified collections per month</caption>
        <tbody>{data.map((d) => <tr key={d.label}><th>{d.full}</th><td>{formatPeso(d.value)}</td></tr>)}</tbody>
      </table>
    </div>
  )
}
