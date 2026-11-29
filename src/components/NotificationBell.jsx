import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Bell, CheckCheck } from 'lucide-react'
import { api } from '../services/api'
import { useAsync } from '../hooks/useAsync'
import { relativeTime } from '../lib/format'

export function NotificationBell() {
  const { data, reload } = useAsync(() => api.myNotifications(), [])
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const items = data || []
  const unread = items.filter((n) => !n.is_read).length

  // Refresh on navigation, window focus and once a minute.
  useEffect(() => { reload({ silent: true }); setOpen(false) }, [pathname, reload])
  useEffect(() => {
    const refresh = () => reload({ silent: true })
    window.addEventListener('focus', refresh)
    const t = setInterval(refresh, 60000)
    return () => { window.removeEventListener('focus', refresh); clearInterval(t) }
  }, [reload])
  useEffect(() => {
    if (!open) return
    const close = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !ref.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close) }
  }, [open])

  const openItem = async (n) => {
    setOpen(false)
    if (!n.is_read) await api.markNotificationRead(n.id).catch(() => {})
    reload({ silent: true })
    if (n.link) navigate(n.link)
  }

  return (
    <div ref={ref} className="relative">
      <button className="relative grid size-11 place-items-center rounded-xl text-slate-700 hover:bg-slate-100" onClick={() => { setOpen(!open); reload({ silent: true }) }} aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} aria-expanded={open}>
        <Bell className="size-5" />
        {unread > 0 && <span className="absolute top-1.5 right-1.5 grid min-w-4.5 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="animate-fade-up card fixed inset-x-3 top-16 z-50 overflow-hidden shadow-xl sm:absolute sm:inset-x-auto sm:top-12 sm:right-0 sm:w-96">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-bold">Notifications</h2>
            {unread > 0 && <button className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700" onClick={async () => { await api.markAllNotificationsRead().catch(() => {}); reload({ silent: true }) }}><CheckCheck className="size-4" /> Mark all read</button>}
          </div>
          <ul className="max-h-[60vh] overflow-y-auto">
            {items.length === 0 && <li className="px-4 py-10 text-center text-sm text-slate-500">You're all caught up.</li>}
            {items.map((n) => (
              <li key={n.id}>
                <button onClick={() => openItem(n)} className={`flex w-full gap-3 border-b border-slate-50 px-4 py-3 text-left hover:bg-slate-50 ${n.is_read ? '' : 'bg-brand-50/50'}`}>
                  <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.is_read ? 'bg-transparent' : 'bg-brand-600'}`} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{n.title}</span>
                    <span className="block text-sm text-slate-600">{n.body}</span>
                    <span className="mt-0.5 block text-xs text-slate-400">{relativeTime(n.created_at)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
