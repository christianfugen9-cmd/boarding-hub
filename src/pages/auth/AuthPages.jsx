import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, GraduationCap, Building2, MailCheck, Check } from 'lucide-react'
import { api } from '../../services/api'
import { useAuth, dashboardPath } from '../../context/AuthContext'
import { useUI } from '../../context/UIContext'
import { Field, Spinner, Img, PageLoader } from '../../components/ui'
import { Logo } from '../../components/Logo'
import { IS_DEMO } from '../../lib/config'
import { isEmail, isPHMobile, normalizePHMobile, passwordIssue } from '../../lib/validation'
import { DEMO_PASSWORD, DEMO_ACCOUNTS } from '../../services/demoData'

function Shell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden lg:block">
        <Img src="https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=70" alt="" className="absolute inset-0 size-full" />
        <div className="absolute inset-0 bg-brand-900/60" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <Link to="/"><Logo light tagline /></Link>
          <div>
            <p className="max-w-md text-3xl font-extrabold tracking-tight">Find your next home away from home.</p>
            <p className="mt-3 max-w-md text-brand-100">Reserve rooms, monitor rent and manage your stay in one place.</p>
          </div>
        </div>
      </div>
      <div className="flex flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-8 inline-block lg:hidden" aria-label="Boarding Hub home"><Logo tagline /></Link>
          <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>}
          <div className="mt-6">{children}</div>
          {footer && <div className="mt-6 text-center text-sm text-slate-600">{footer}</div>}
          <p className="mt-6 text-center"><Link to="/" className="text-sm text-slate-500 hover:text-brand-700">← Back to home</Link></p>
        </div>
      </div>
    </div>
  )
}

function PasswordInput({ id, value, onChange, autoComplete }) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <input id={id} type={show ? 'text' : 'password'} className="input pr-12" value={value} onChange={onChange} autoComplete={autoComplete} />
      <button type="button" onClick={() => setShow(!show)} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-slate-500" aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
      </button>
    </div>
  )
}

const SubmitButton = ({ busy, children }) => (
  <button className="btn btn-primary w-full" disabled={busy}>{busy && <Spinner className="size-4 !text-white" />}{children}</button>
)
const Alert = ({ children }) => <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">{children}</p>

// Local demo mode only (the panel is hidden when Supabase is connected).
const DEMO_LOGINS = [
  ['Tenant 1', DEMO_ACCOUNTS.tenant1], ['Tenant 2', DEMO_ACCOUNTS.tenant2],
  ['Dapitan landlord', DEMO_ACCOUNTS.dapitanLandlord], ['Dipolog landlord', DEMO_ACCOUNTS.dipologLandlord],
  ['Admin', DEMO_ACCOUNTS.admin],
]

export function Login() {
  const { profile, loading, suspended } = useAuth()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (loading) return <PageLoader />
  if (profile) {
    const home = dashboardPath(profile.role)
    const from = location.state?.from
    return <Navigate to={from?.startsWith(home) ? from : home} replace />
  }

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!isEmail(form.email) || !form.password) return setError('Enter your email and password.')
    setBusy(true)
    try { await api.signIn(form) } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <Shell title="Welcome back" subtitle="Log in to your Boarding Hub account."
      footer={<>New here? <Link to="/register" className="font-semibold text-brand-700">Create an account</Link></>}>
      {(error || suspended) && <Alert>{error || 'This account is suspended. Contact the administrator.'}</Alert>}
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Email" htmlFor="email"><input id="email" type="email" className="input" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label="Password" htmlFor="password"><PasswordInput id="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
        <div className="text-right"><Link to="/forgot-password" className="text-sm font-semibold text-brand-700">Forgot password?</Link></div>
        <SubmitButton busy={busy}>Log in</SubmitButton>
      </form>
      {IS_DEMO && (
        <div className="mt-6 rounded-2xl border border-dashed border-brand-600/40 bg-brand-50/60 p-4">
          <p className="text-xs font-bold text-brand-900">Fictional demo accounts</p>
          <p className="mt-1 text-xs text-slate-600">Password: <code className="font-semibold">{DEMO_PASSWORD}</code></p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {DEMO_LOGINS.map(([label, email]) => (
              <button key={email} type="button" className="btn btn-secondary btn-sm" onClick={() => { setError(''); setForm({ email, password: DEMO_PASSWORD }) }}>{label}</button>
            ))}
          </div>
        </div>
      )}
    </Shell>
  )
}

export function Register() {
  const { profile, loading } = useAuth()
  const [params] = useSearchParams()
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', password: '', confirm: '', role: params.get('role') === 'landlord' ? 'landlord' : 'tenant' })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [verify, setVerify] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  if (loading) return <PageLoader />
  if (profile) return <Navigate to={dashboardPath(profile.role)} replace />

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    const x = {}
    if (form.full_name.trim().length < 2) x.full_name = 'Enter your full name.'
    if (!isEmail(form.email)) x.email = 'Enter a valid email address.'
    if (!isPHMobile(form.phone)) x.phone = 'Use a PH mobile number, e.g. 09171234567 or +639171234567.'
    const pw = passwordIssue(form.password)
    if (pw) x.password = pw
    if (form.confirm !== form.password) x.confirm = 'Passwords do not match.'
    setErrors(x)
    if (Object.keys(x).length) return
    setBusy(true)
    try {
      const { needsVerification } = await api.signUp({ ...form, phone: normalizePHMobile(form.phone) })
      if (needsVerification) setVerify(true)
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  if (verify) return (
    <Shell title="Check your email">
      <div className="card flex flex-col items-center p-8 text-center">
        <MailCheck className="size-10 text-brand-700" />
        <p className="mt-4 text-sm text-slate-600">We sent a verification link to <b>{form.email}</b>. Open it, then log in.</p>
        <Link to="/login" className="btn btn-primary mt-6">Go to login</Link>
      </div>
    </Shell>
  )

  return (
    <Shell title="Create your account" subtitle={IS_DEMO ? 'Demo mode: this account is saved in this browser only.' : 'It takes less than a minute.'}
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-brand-700">Log in</Link></>}>
      {error && <Alert>{error}</Alert>}
      <form onSubmit={submit} className="space-y-4" noValidate>
        <fieldset>
          <legend className="label">I am a…</legend>
          <div className="grid grid-cols-2 gap-3">
            {[['tenant', 'Tenant', 'Find a room', GraduationCap], ['landlord', 'Landlord', 'List properties', Building2]].map(([v, t, d, Icon]) => (
              <label key={v} className={`relative flex cursor-pointer flex-col gap-1 rounded-xl border p-4 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500 ${form.role === v ? 'border-brand-700 bg-brand-50 ring-1 ring-brand-700' : 'border-slate-300 bg-white'}`}>
                <input type="radio" name="role" value={v} checked={form.role === v} onChange={set('role')} className="sr-only" />
                <Icon className="size-5 text-brand-700" /><span className="text-sm font-bold">{t}</span><span className="text-xs text-slate-500">{d}</span>
                {form.role === v && <Check className="absolute top-3 right-3 size-4 text-brand-700" />}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Full name" htmlFor="full_name" error={errors.full_name}><input id="full_name" className="input" autoComplete="name" value={form.full_name} onChange={set('full_name')} maxLength={120} /></Field>
        <Field label="Email" htmlFor="email" error={errors.email}><input id="email" type="email" className="input" autoComplete="email" value={form.email} onChange={set('email')} /></Field>
        <Field label="Mobile number" htmlFor="phone" error={errors.phone}><input id="phone" type="tel" inputMode="tel" className="input" autoComplete="tel" placeholder="09171234567" value={form.phone} onChange={set('phone')} /></Field>
        <Field label="Password" htmlFor="password" error={errors.password} hint="At least 8 characters with letters and numbers."><PasswordInput id="password" autoComplete="new-password" value={form.password} onChange={set('password')} /></Field>
        <Field label="Confirm password" htmlFor="confirm" error={errors.confirm}><PasswordInput id="confirm" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} /></Field>
        <SubmitButton busy={busy}>Create account</SubmitButton>
      </form>
    </Shell>
  )
}

export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(null)
  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!isEmail(email)) return setError('Enter a valid email address.')
    setBusy(true)
    try { setSent(await api.requestPasswordReset(email)) } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  return (
    <Shell title="Forgot your password?" subtitle="We'll help you set a new one." footer={<Link to="/login" className="font-semibold text-brand-700">Back to login</Link>}>
      {error && <Alert>{error}</Alert>}
      {sent ? (
        <div className="card p-6 text-sm text-slate-600" role="status">
          {sent.demo ? <>
            <p><b>Demo mode:</b> no email is sent. If an account exists for {email}, you can set a new password now.</p>
            <Link to="/reset-password" className="btn btn-primary mt-4 w-full">Continue to reset</Link>
          </> : <p>If an account exists for <b>{email}</b>, a reset link is on its way. Check your inbox.</p>}
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="Email" htmlFor="email"><input id="email" type="email" className="input" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <SubmitButton busy={busy}>Send reset link</SubmitButton>
        </form>
      )}
    </Shell>
  )
}

export function ResetPassword() {
  const { toast } = useUI()
  const { loading, profile } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ password: '', confirm: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  if (loading) return <PageLoader />
  const allowed = IS_DEMO ? api.canResetPassword() : !!profile
  const submit = async (e) => {
    e.preventDefault()
    const issue = passwordIssue(form.password) || (form.confirm !== form.password ? 'Passwords do not match.' : null)
    if (issue) return setError(issue)
    setBusy(true)
    try {
      await api.updatePassword(form.password)
      await api.signOut()
      toast('Password updated. Please log in.')
      navigate('/login')
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  return (
    <Shell title="Set a new password">
      {error && <Alert>{error}</Alert>}
      {!allowed ? (
        <div className="card p-6 text-sm text-slate-600">
          <p>This reset link is invalid or has expired.</p>
          <Link to="/forgot-password" className="btn btn-primary mt-4 w-full">Request a new link</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="New password" htmlFor="pw" hint="At least 8 characters with letters and numbers."><PasswordInput id="pw" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
          <Field label="Confirm new password" htmlFor="pw2"><PasswordInput id="pw2" autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} /></Field>
          <SubmitButton busy={busy}>Update password</SubmitButton>
        </form>
      )}
    </Shell>
  )
}
