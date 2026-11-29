import { useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Download, RefreshCw, WifiOff, FlaskConical, Share, MoreVertical, MonitorDown } from 'lucide-react'
import { useInstallPrompt, useOnline, platform } from '../lib/pwa'
import { IS_DEMO } from '../lib/config'
import { Modal } from './ui'
import { api } from '../services/api'

/** Prompts the user when a new app version is ready. */
export function UpdatePrompt() {
  const { needRefresh: [needRefresh, setNeedRefresh], updateServiceWorker } = useRegisterSW()
  if (!needRefresh) return null
  return (
    <div className="animate-fade-up fixed inset-x-4 bottom-20 z-[65] mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-ink p-4 text-white shadow-xl sm:bottom-6" role="alert">
      <RefreshCw className="size-5 shrink-0 text-brand-200" />
      <p className="flex-1 text-sm">A new version of Boarding Hub is ready.</p>
      <button className="btn btn-sm bg-white/10 text-white hover:bg-white/20" onClick={() => setNeedRefresh(false)}>Later</button>
      <button className="btn btn-sm bg-brand-500 text-white hover:bg-brand-600" onClick={() => updateServiceWorker(true)}>Reload</button>
    </div>
  )
}

export function OfflineBanner() {
  const online = useOnline()
  if (online) return null
  return (
    <div className="sticky top-0 z-[55] flex items-center justify-center gap-2 bg-amber-500 px-4 py-2 text-center text-sm font-medium text-amber-950" role="status">
      <WifiOff className="size-4 shrink-0" />
      You're offline. Browsing saved pages only — reservations, payments and uploads need internet.
    </div>
  )
}

export function DemoBanner() {
  const [busy, setBusy] = useState(false)
  if (!IS_DEMO) return null
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-brand-900 px-4 py-1.5 text-center text-xs text-brand-100">
      <span className="inline-flex items-center gap-1.5 font-semibold"><FlaskConical className="size-3.5" /> Local demo mode</span>
      <span className="text-brand-200/90"><span className="sm:hidden">Fictional data, this browser only.</span><span className="hidden sm:inline">Fictional data stored in this browser only — not a secured live backend.</span></span>
      <button disabled={busy} className="underline underline-offset-2 hover:text-white"
        onClick={async () => { setBusy(true); await api.resetDemo(); location.assign('/') }}>Reset demo data</button>
    </div>
  )
}

/** "Install App" button: native prompt where supported, otherwise browser-specific instructions. */
export function InstallButton({ className = 'btn btn-secondary btn-sm', label = 'Install App' }) {
  const { canPrompt, installed, prompt } = useInstallPrompt()
  const [open, setOpen] = useState(false)
  if (installed) return null
  const p = platform()
  return (
    <>
      <button className={className} onClick={async () => { if (canPrompt) await prompt(); else setOpen(true) }}>
        <Download className="size-4" /> {label}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Install Boarding Hub" size="sm">
        <p className="text-sm text-slate-600">Add Boarding Hub to your home screen for a full-screen, app-like experience. It uses the same account and data as the website.</p>
        <ol className="mt-4 space-y-3 text-sm">
          {p === 'ios' && <>
            <li className="flex gap-3"><Share className="size-5 shrink-0 text-brand-700" /> Open this page in <b>Safari</b>, then tap the <b>Share</b> button.</li>
            <li className="flex gap-3"><Download className="size-5 shrink-0 text-brand-700" /> Choose <b>Add to Home Screen</b>, then tap <b>Add</b>.</li>
          </>}
          {p === 'android' && <>
            <li className="flex gap-3"><MoreVertical className="size-5 shrink-0 text-brand-700" /> In Chrome, tap the <b>⋮ menu</b> at the top right.</li>
            <li className="flex gap-3"><Download className="size-5 shrink-0 text-brand-700" /> Tap <b>Install app</b> or <b>Add to Home screen</b>.</li>
          </>}
          {p === 'desktop' && <>
            <li className="flex gap-3"><MonitorDown className="size-5 shrink-0 text-brand-700" /> In Chrome or Edge, click the <b>install icon</b> in the address bar (or menu → <b>Install Boarding Hub</b>).</li>
            <li className="flex gap-3"><Share className="size-5 shrink-0 text-brand-700" /> On Safari for Mac: <b>File → Add to Dock</b>.</li>
          </>}
        </ol>
        <p className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Installation requires HTTPS (or localhost) and a supported browser. Boarding Hub is a Progressive Web App, not an app-store download.</p>
      </Modal>
    </>
  )
}
