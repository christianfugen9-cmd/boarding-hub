import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Menu, X, LayoutDashboard } from 'lucide-react'
import { Logo } from './Logo'
import { InstallButton } from './AppChrome'
import { useAuth, dashboardPath } from '../context/AuthContext'

const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/find', label: 'Find a Room' },
  { to: '/#how-it-works', label: 'How It Works' },
  { to: '/#landlords', label: 'For Landlords' },
  { to: '/about', label: 'About Us' },
]

export default function PublicLayout() {
  const { profile } = useAuth()
  const [open, setOpen] = useState(false)
  const { pathname, hash } = useLocation()
  useEffect(() => setOpen(false), [pathname, hash])

  const isActive = (to) => (to.includes('#') ? `/${hash}` === to : pathname === to && !hash)

  const authButtons = (block) => profile ? (
    <Link to={dashboardPath(profile.role)} className={`btn btn-primary btn-sm ${block ? 'w-full' : ''}`}><LayoutDashboard className="size-4" /> Dashboard</Link>
  ) : (
    <>
      <Link to="/login" className={`btn btn-ghost btn-sm ${block ? 'w-full border border-slate-200' : ''}`}>Login</Link>
      <Link to="/register" className={`btn btn-primary btn-sm ${block ? 'w-full' : ''}`}>Get Started</Link>
    </>
  )

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/90 backdrop-blur">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Link to="/" aria-label="Boarding Hub home"><Logo /></Link>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
            {LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} className={() => `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive(l.to) ? 'bg-brand-50 text-brand-800' : 'text-slate-600 hover:text-ink'}`}>{l.label}</NavLink>
            ))}
          </nav>
          <div className="hidden items-center gap-2 lg:flex">{authButtons(false)}</div>
          <button className="grid size-11 place-items-center rounded-xl text-slate-700 hover:bg-slate-100 lg:hidden" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Menu">
            {open ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
        {open && (
          <nav className="animate-fade-up border-t border-slate-100 bg-white lg:hidden" aria-label="Mobile">
            <div className="container-page flex flex-col gap-1 py-3">
              {LINKS.map((l) => (
                <Link key={l.to} to={l.to} onClick={() => setOpen(false)} className={`rounded-xl px-3 py-3 text-sm font-medium ${isActive(l.to) ? 'bg-brand-50 text-brand-800' : 'text-slate-700'}`}>{l.label}</Link>
              ))}
              <div className="mt-2 grid grid-cols-2 gap-2 [&>*:only-child]:col-span-2">{authButtons(true)}</div>
              <InstallButton className="btn btn-secondary btn-sm mt-1 w-full" />
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1"><Outlet /></main>

      <footer className="mt-20 bg-brand-900 text-brand-100">
        <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <Logo tagline light />
            <p className="mt-4 max-w-xs text-sm text-brand-100/80">A simpler way for students to find boarding houses and for landlords to manage them.</p>
            <InstallButton className="btn btn-sm mt-5 bg-white/10 text-white hover:bg-white/20" />
          </div>
          {[
            ['For tenants', [['/find', 'Find a Room'], ['/#how-it-works', 'How It Works'], ['/register', 'Create an account']]],
            ['For landlords', [['/#landlords', 'Why list with us'], ['/#pricing', 'Pricing'], ['/register?role=landlord', 'List your property']]],
            ['Company', [['/about', 'About Us'], ['/#faq', 'FAQ'], ['/login', 'Login']]],
          ].map(([title, links]) => (
            <div key={title}>
              <h3 className="text-sm font-semibold text-white">{title}</h3>
              <ul className="mt-3 space-y-2.5">
                {links.map(([to, label]) => <li key={label}><Link to={to} className="text-sm text-brand-100/80 hover:text-white">{label}</Link></li>)}
              </ul>
            </div>
          ))}
        </div>
        <div className="border-t border-white/10">
          <div className="container-page flex flex-col gap-1 py-5 text-xs text-brand-100/70 sm:flex-row sm:justify-between">
            <p>© {new Date().getFullYear()} Boarding Hub. A Technopreneurship school prototype.</p>
            <p>Demo listings and accounts are fictional. Photos from Unsplash.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
