import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Users, Building2, ShieldCheck, Clock, DoorOpen, CalendarCheck, KeyRound, GraduationCap, Eye, Check, X, EyeOff, Search } from 'lucide-react'
import { api } from '../../services/api'
import { useAsync, useAction } from '../../hooks/useAsync'
import { useAuth } from '../../context/AuthContext'
import { useUI } from '../../context/UIContext'
import { PageHeader, StatCard, EmptyState, StatusBadge, Tabs, Img, Badge, Spinner } from '../../components/ui'
import { Loaded } from '../../components/shared'
import { formatDate, formatPeso } from '../../lib/format'

export function AdminOverview() {
  const { profile } = useAuth()
  const q = useAsync(() => api.adminStats(), [])
  return (
    <>
      <PageHeader title="Platform overview" subtitle="Basic platform statistics." actions={<Link to="/admin/properties" className="btn btn-primary"><ShieldCheck className="size-4" /> Review listings</Link>} />
      {profile.is_demo && <p className="mb-4 rounded-xl bg-amber-50 px-4 py-2.5 text-xs text-amber-800">Statistics reflect fictional demonstration data.</p>}
      <Loaded query={q}>{(s) => (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard icon={GraduationCap} label="Tenants" value={s.tenants} />
          <StatCard icon={Users} tone="sky" label="Landlords" value={s.landlords} />
          <StatCard icon={Building2} label="Published listings" value={s.published} hint={`${s.properties} total`} />
          <StatCard icon={Clock} tone={s.pending ? 'amber' : 'slate'} label="Awaiting review" value={s.pending} hint={s.pending ? <Link to="/admin/properties" className="font-semibold text-brand-700">Review →</Link> : 'Queue is clear'} />
          <StatCard icon={DoorOpen} tone="slate" label="Active rooms" value={s.rooms} />
          <StatCard icon={CalendarCheck} tone="slate" label="Reservations" value={s.reservations} />
          <StatCard icon={KeyRound} label="Active tenancies" value={s.activeTenancies} />
        </div>
      )}</Loaded>
    </>
  )
}

export function AdminProperties() {
  const q = useAsync(() => api.adminProperties(), [])
  const [tab, setTab] = useState('pending')
  const { confirm, toast } = useUI()
  const { busy, run } = useAction(toast)
  const act = async (p, status) => {
    const cfg = {
      published: { title: 'Publish listing?', message: `${p.name} will appear in public search.`, confirmText: 'Publish' },
      rejected: { title: 'Reject listing?', message: 'The landlord can edit and resubmit.', confirmText: 'Reject', tone: 'danger', input: { label: 'Reason', required: true } },
      unpublished: { title: 'Unpublish listing?', message: `${p.name} will be removed from public search.`, confirmText: 'Unpublish', tone: 'danger', input: { label: 'Reason', placeholder: 'e.g. Inappropriate photos', required: true } },
    }[status]
    const { ok, value } = await confirm(cfg)
    if (ok && (await run(p.id, () => api.setPropertyStatus(p.id, status, value), `Listing ${status}.`))) q.reload({ silent: true })
  }
  return (
    <>
      <PageHeader title="Listings" subtitle="Approve new listings and unpublish inappropriate ones." />
      <Loaded query={q}>{(list) => {
        const by = (s) => list.filter((p) => p.status === s)
        const shown = tab === 'all' ? list : by(tab)
        return (
          <>
            <Tabs value={tab} onChange={setTab} tabs={[{ value: 'pending', label: 'Pending review', count: by('pending').length }, { value: 'published', label: 'Published', count: by('published').length }, { value: 'unpublished', label: 'Unpublished', count: by('unpublished').length }, { value: 'all', label: 'All', count: list.length }]} />
            {shown.length === 0 ? <EmptyState icon={ShieldCheck} title="Nothing to show" message={tab === 'pending' ? 'No listings are awaiting review.' : null} /> : (
              <ul className="space-y-4">{shown.map((p) => (
                <li key={p.id} className="card flex flex-col overflow-hidden sm:flex-row">
                  <Img src={p.cover_url} alt="" className="aspect-[16/9] w-full sm:aspect-auto sm:w-48" />
                  <div className="flex flex-1 flex-col gap-3 p-5 md:flex-row md:items-start md:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2"><h2 className="font-bold">{p.name}</h2><StatusBadge status={p.status} kind="property" />{p.is_demo && <Badge>Demo</Badge>}</div>
                      <p className="mt-1 text-sm text-slate-600">{p.address}</p>
                      <p className="mt-1 text-sm text-slate-500">Landlord: {p.landlord?.full_name} · {p.landlord?.email}</p>
                      <p className="mt-1 text-xs text-slate-400">{p.rooms.length} rooms{p.min_rent != null && ` · from ${formatPeso(p.min_rent)}`} · Submitted {formatDate(p.created_at)}</p>
                      {p.admin_remarks && <p className="mt-2 text-xs text-slate-500">Remarks: {p.admin_remarks}</p>}
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Link to={`/properties/${p.id}`} className="btn btn-ghost btn-sm"><Eye className="size-4" /> Preview</Link>
                      {busy === p.id && <Spinner className="size-5 self-center" />}
                      {['pending', 'unpublished', 'rejected'].includes(p.status) && <button disabled={!!busy} className="btn btn-primary btn-sm" onClick={() => act(p, 'published')}><Check className="size-4" /> Publish</button>}
                      {p.status === 'pending' && <button disabled={!!busy} className="btn btn-secondary btn-sm" onClick={() => act(p, 'rejected')}><X className="size-4" /> Reject</button>}
                      {p.status === 'published' && <button disabled={!!busy} className="btn btn-secondary btn-sm !text-red-600" onClick={() => act(p, 'unpublished')}><EyeOff className="size-4" /> Unpublish</button>}
                    </div>
                  </div>
                </li>))}
              </ul>
            )}
          </>
        )
      }}</Loaded>
    </>
  )
}

export function AdminUsers() {
  const { profile } = useAuth()
  const q = useAsync(() => api.adminUsers(), [])
  const [search, setSearch] = useState('')
  const { confirm, toast } = useUI()
  const { busy, run } = useAction(toast)
  const update = async (u, patch, label) => {
    const { ok } = await confirm({ title: `${label}?`, message: `${u.full_name} (${u.email})`, confirmText: label, tone: patch.status === 'suspended' || patch.role === 'admin' ? 'danger' : 'primary' })
    if (ok && (await run(u.id, () => api.adminUpdateUser(u.id, patch), 'User updated.'))) q.reload({ silent: true })
  }
  return (
    <>
      <PageHeader title="Users" subtitle="Roles are changed only by administrators, enforced in the database." />
      <div className="relative mb-4 max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-slate-400" />
        <input type="search" className="input pl-11" placeholder="Search name or email" aria-label="Search users" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <Loaded query={q}>{(list) => {
        const s = search.trim().toLowerCase()
        const shown = list.filter((u) => !s || `${u.full_name} ${u.email}`.toLowerCase().includes(s))
        if (shown.length === 0) return <EmptyState icon={Users} title="No users found" />
        return (
          <div className="card table-wrap">
            <table className="table">
              <thead><tr><th>User</th><th>Phone</th><th>Role</th><th>Status</th><th>Joined</th><th className="text-right">Actions</th></tr></thead>
              <tbody>{shown.map((u) => (
                <tr key={u.id}>
                  <td><p className="font-semibold whitespace-nowrap">{u.full_name || '—'} {u.is_demo && <Badge>Demo</Badge>}</p><p className="text-xs text-slate-500">{u.email}</p></td>
                  <td className="whitespace-nowrap">{u.phone || '—'}</td>
                  <td>
                    {u.id === profile.id ? <Badge tone="blue">Admin (you)</Badge> : (
                      <select aria-label={`Role for ${u.full_name}`} className="input !min-h-9 !w-32 !py-1.5 text-sm" value={u.role} disabled={busy === u.id}
                        onChange={(e) => update(u, { role: e.target.value }, `Change role to ${e.target.value}`)}>
                        <option value="tenant">Tenant</option><option value="landlord">Landlord</option><option value="admin">Admin</option>
                      </select>
                    )}
                  </td>
                  <td><StatusBadge status={u.status} /></td>
                  <td className="whitespace-nowrap">{formatDate(u.created_at)}</td>
                  <td className="text-right">{u.id !== profile.id && (
                    u.status === 'active'
                      ? <button className="btn btn-ghost btn-sm !text-red-600" disabled={busy === u.id} onClick={() => update(u, { status: 'suspended' }, 'Suspend user')}>Suspend</button>
                      : <button className="btn btn-secondary btn-sm" disabled={busy === u.id} onClick={() => update(u, { status: 'active' }, 'Reactivate user')}>Reactivate</button>
                  )}</td>
                </tr>))}
              </tbody>
            </table>
          </div>
        )
      }}</Loaded>
    </>
  )
}
