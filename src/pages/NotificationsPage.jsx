import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck } from 'lucide-react'
import { api } from '../services/api'
import { useAsync } from '../hooks/useAsync'
import { PageHeader, EmptyState } from '../components/ui'
import { Loaded } from '../components/shared'
import { formatDateTime } from '../lib/format'

/** Full in-app notification list (tenant and landlord). Only the signed-in user's notifications are returned. */
export default function NotificationsPage() {
  const q = useAsync(() => api.myNotifications(), [])
  const navigate = useNavigate()
  const open = async (n) => {
    if (!n.is_read) await api.markNotificationRead(n.id).catch(() => {})
    if (n.link) navigate(n.link)
    else q.reload({ silent: true })
  }
  const unread = (q.data || []).filter((n) => !n.is_read).length
  return (
    <>
      <PageHeader title="Notifications" subtitle="Updates about your reservations, move-outs, payments and requests."
        actions={unread > 0 && <button className="btn btn-secondary" onClick={async () => { await api.markAllNotificationsRead().catch(() => {}); q.reload({ silent: true }) }}><CheckCheck className="size-4" /> Mark all read</button>} />
      <Loaded query={q}>{(list) => list.length === 0 ? <EmptyState icon={Bell} title="You're all caught up" message="New updates will appear here." /> : (
        <ul className="card divide-y divide-slate-100 overflow-hidden">{list.map((n) => (
          <li key={n.id}>
            <button onClick={() => open(n)} className={`flex w-full gap-3 px-5 py-4 text-left hover:bg-slate-50 ${n.is_read ? '' : 'bg-brand-50/50'}`}>
              <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.is_read ? 'bg-slate-200' : 'bg-brand-600'}`} aria-hidden />
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{n.title}{!n.is_read && <span className="sr-only"> (unread)</span>}</span>
                <span className="block text-sm text-slate-600">{n.body}</span>
                <span className="mt-0.5 block text-xs text-slate-400">{formatDateTime(n.created_at)}</span>
              </span>
            </button>
          </li>))}
        </ul>
      )}</Loaded>
    </>
  )
}
