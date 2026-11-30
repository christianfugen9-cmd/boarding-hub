import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { LogOut, Menu, LayoutDashboard, Search, CalendarCheck, BedDouble, Wallet, Wrench, UserRound, Building2, DoorOpen, Users, Settings, ShieldCheck, Bell, DoorClosed } from 'lucide-react'
import { Logo, LogoMark } from './Logo'
import { NotificationBell } from './NotificationBell'
import { InstallButton } from './AppChrome'
import { Modal } from './ui'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import { initials } from '../lib/format'

// [path, label, icon, showInBottomBar]
const NAV = {
  tenant: [
    ['/tenant', 'Overview', LayoutDashboard, true], ['/tenant/find', 'Find a Room', Search, true],
    ['/tenant/reservations', 'My Reservations', CalendarCheck], ['/tenant/room', 'My Room', BedDouble],
    ['/tenant/payments', 'Rental Payments', Wallet, true], ['/tenant/maintenance', 'Maintenance Requests', Wrench, true],
    ['/tenant/notifications', 'Notifications', Bell], ['/tenant/profile', 'Profile', UserRound],
  ],
  landlord: [
    ['/landlord', 'Overview', LayoutDashboard, true], ['/landlord/properties', 'My Properties', Building2],
    ['/landlord/rooms', 'Rooms', DoorOpen, true], ['/landlord/reservations', 'Reservations', CalendarCheck, true],
    ['/landlord/tenants', 'Tenants', Users], ['/landlord/payments', 'Payments', Wallet, true],
    ['/landlord/maintenance', 'Maintenance', Wrench], ['/landlord/move-outs', 'Move-out Requests', DoorClosed],
    ['/landlord/notifications', 'Notifications', Bell], ['/landlord/settings', 'Settings', Settings],
  ],
  admin: [
    ['/admin', 'Overview', LayoutDashboard, true], ['/admin/properties', 'Listings', ShieldCheck, true],
    ['/admin/users', 'Users', Users, true], ['/admin/settings', 'Settings', Settings, true],
  ],
}
const SHORT = { 'Rental Payments': 'Payments', 'Maintenance Requests': 'Repairs', 'Find a Room': 'Find', Reservations: 'Requests' }

export default function DashboardLayout({ role }) {
  const { profile, signOut } = useAuth()
  const { confirm } = useUI()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [menu, setMenu] = useState(false)
  const items = NAV[role]
  const bottom = items.filter((i) => i[3])
  useEffect(() => { setMenu(false); window.scrollTo(0, 0) }, [pathname])

  const logout = async () => {
    setMenu(false)
    const { ok } = await confirm({ title: 'Log out?', message: 'You will need to log in again to access your dashboard.', confirmText: 'Log out' })
    if (!ok) return
    navigate('/')
    await signOut()
  }

  const link = ([to, label, Icon]) => (
    <NavLink key={to} to={to} end={to === `/${role}`}
      className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition ${isActive ? 'bg-brand-50 text-brand-800' : 'text-slate-600 hover:bg-slate-50 hover:text-ink'}`}>
      <Icon className="size-5" /> {label}
    </NavLink>
  )
  const roleLabel = { tenant: 'Tenant', landlord: 'Landlord', admin: 'Administrator' }[role]

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
        <Link to="/" className="flex h-16 items-center px-5" aria-label="Boarding Hub home"><Logo /></Link>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3" aria-label="Dashboard">{items.map(link)}</nav>
        <div className="space-y-2 border-t border-slate-100 p-3">
          <InstallButton className="btn btn-secondary btn-sm w-full" />
          <button onClick={logout} className="btn btn-ghost w-full justify-start"><LogOut className="size-5" /> Logout</button>
        </div>
      </aside>

      <header className="pt-safe sticky top-0 z-20 border-b border-slate-200/70 bg-white/90 backdrop-blur">
        <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2 lg:hidden" aria-label="Boarding Hub home"><LogoMark className="size-8" /><span className="font-extrabold">Boarding <span className="text-brand-700">Hub</span></span></Link>
          <span className="hidden text-sm font-semibold text-slate-500 lg:block">{roleLabel} dashboard</span>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <Link to={items.at(-1)[0]} className="flex items-center gap-2.5 rounded-xl p-1 hover:bg-slate-50" aria-label="Account">
              <span className="grid size-9 place-items-center rounded-full bg-brand-700 text-xs font-bold text-white">{initials(profile.full_name)}</span>
              <span className="hidden max-w-44 flex-col leading-tight sm:flex"><span className="truncate text-sm font-semibold">{profile.full_name}</span><span className="text-xs text-slate-500">{roleLabel}</span></span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6 pb-28 sm:px-6 lg:px-8 lg:pb-12"><Outlet /></main>

      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white lg:hidden" aria-label="Primary">
        <div className="flex">
          {bottom.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === `/${role}`} className={({ isActive }) => `flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold ${isActive ? 'text-brand-700' : 'text-slate-500'}`}>
              <Icon className="size-5" />{SHORT[label] || label}
            </NavLink>
          ))}
          <button onClick={() => setMenu(true)} className="flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold text-slate-500"><Menu className="size-5" />More</button>
        </div>
      </nav>

      <Modal open={menu} onClose={() => setMenu(false)} title="Menu" size="sm">
        <nav className="space-y-1">{items.map(link)}</nav>
        <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
          <InstallButton className="btn btn-secondary w-full" />
          <button onClick={logout} className="btn btn-ghost w-full justify-start"><LogOut className="size-5" /> Logout</button>
        </div>
      </Modal>
    </div>
  )
}
