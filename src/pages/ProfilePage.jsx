import { useState } from 'react'
import { Check } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import { useAction } from '../hooks/useAsync'
import { Field, PageHeader, Spinner, Badge } from '../components/ui'
import { InstallButton } from '../components/AppChrome'
import { isPHMobile, normalizePHMobile, passwordIssue } from '../lib/validation'

/** Tenant "Profile" and landlord/admin "Settings". */
export default function ProfilePage({ title = 'Profile' }) {
  const { profile, refreshProfile } = useAuth()
  const { toast } = useUI()
  const { busy, run } = useAction(toast)
  const [form, setForm] = useState({ full_name: profile.full_name, phone: profile.phone || '' })
  const [errors, setErrors] = useState({})
  const [pw, setPw] = useState({ password: '', confirm: '' })
  const [pwError, setPwError] = useState('')

  const saveProfile = async (e) => {
    e.preventDefault()
    const x = {}
    if (form.full_name.trim().length < 2) x.full_name = 'Enter your full name.'
    if (!isPHMobile(form.phone)) x.phone = 'Enter a valid PH mobile number.'
    setErrors(x)
    if (Object.keys(x).length) return
    await run('profile', async () => { await api.updateProfile({ ...form, phone: normalizePHMobile(form.phone) }); await refreshProfile() }, 'Profile saved.')
  }
  const savePassword = async (e) => {
    e.preventDefault()
    const issue = passwordIssue(pw.password) || (pw.password !== pw.confirm ? 'Passwords do not match.' : null)
    setPwError(issue || '')
    if (issue) return
    if (await run('password', () => api.updatePassword(pw.password), 'Password updated.')) setPw({ password: '', confirm: '' })
  }

  return (
    <>
      <PageHeader title={title} subtitle="Manage your account details." />
      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={saveProfile} className="card space-y-4 p-6" noValidate>
          <div className="flex items-center justify-between"><h2 className="font-bold">Account details</h2>{profile.is_demo && <Badge tone="amber">Demo account</Badge>}</div>
          <Field label="Full name" htmlFor="p-name" error={errors.full_name}><input id="p-name" className="input" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} maxLength={120} /></Field>
          <Field label="Email" htmlFor="p-email" hint="Email cannot be changed here."><input id="p-email" className="input" value={profile.email} disabled /></Field>
          <Field label="Mobile number" htmlFor="p-phone" error={errors.phone}><input id="p-phone" type="tel" className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          <button className="btn btn-primary" disabled={busy === 'profile'}>{busy === 'profile' && <Spinner className="size-4 !text-white" />}Save changes</button>
        </form>
        <div className="space-y-6">
          <form onSubmit={savePassword} className="card space-y-4 p-6" noValidate>
            <h2 className="font-bold">Change password</h2>
            <Field label="New password" htmlFor="p-pw"><input id="p-pw" type="password" autoComplete="new-password" className="input" value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} /></Field>
            <Field label="Confirm new password" htmlFor="p-pw2" error={pwError}><input id="p-pw2" type="password" autoComplete="new-password" className="input" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></Field>
            <button className="btn btn-secondary" disabled={busy === 'password'}>{busy === 'password' && <Spinner className="size-4" />}Update password</button>
          </form>
          <div className="card p-6">
            <h2 className="font-bold">Mobile app</h2>
            <p className="mt-1 mb-4 text-sm text-slate-500">Install Boarding Hub on this device. Your account and data stay the same.</p>
            <InstallButton className="btn btn-secondary" />
          </div>
          {profile.role === 'landlord' && (
            <div className="card p-6">
              <h2 className="font-bold">Plans (proposed)</h2>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                <li className="flex gap-2"><Check className="size-5 shrink-0 text-brand-600" /><span><b>Basic — Free:</b> one property, up to five rooms.</span></li>
                <li className="flex gap-2"><Check className="size-5 shrink-0 text-brand-600" /><span><b>Premium — ₱199/month:</b> multiple properties, more rooms, rental reports.</span></li>
              </ul>
              <p className="mt-3 text-xs text-slate-500">Pricing is for the school pitch only. No payments are collected and no limits are enforced in this prototype.</p>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
