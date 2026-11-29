import { createContext, useCallback, useContext, useRef, useState } from 'react'
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'
import { Modal } from '../components/ui'

const UIContext = createContext(null)

export function UIProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const [dialog, setDialog] = useState(null)
  const [value, setValue] = useState('')
  const resolver = useRef(null)

  const toast = useCallback((message, type = 'success') => {
    const id = Math.random().toString(36).slice(2)
    setToasts((t) => [...t, { id, message, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200)
  }, [])

  /** confirm({ title, message, confirmText, tone: 'danger'|'primary', input: { label, placeholder, required } }) → { ok, value } */
  const confirm = useCallback((opts) => new Promise((resolve) => {
    resolver.current = resolve
    setValue('')
    setDialog(opts)
  }), [])

  const close = (ok) => {
    if (ok && dialog?.input?.required && !value.trim()) return
    resolver.current?.({ ok, value: value.trim() })
    setDialog(null)
  }

  const icons = { success: CheckCircle2, error: AlertCircle, info: Info }
  const tones = { success: 'text-brand-600', error: 'text-red-600', info: 'text-sky-600' }

  return (
    <UIContext.Provider value={{ toast, confirm }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[70] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:items-end sm:px-6" aria-live="polite">
        {toasts.map((t) => {
          const Icon = icons[t.type]
          return (
            <div key={t.id} role="status" className="animate-fade-up pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-lg">
              <Icon className={`mt-0.5 size-5 shrink-0 ${tones[t.type]}`} />
              <p className="flex-1 text-sm text-slate-700">{t.message}</p>
              <button onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} className="text-slate-400 hover:text-slate-600" aria-label="Dismiss"><X className="size-4" /></button>
            </div>
          )
        })}
      </div>
      <Modal open={!!dialog} onClose={() => close(false)} title={dialog?.title} size="sm">
        {dialog && (
          <form onSubmit={(e) => { e.preventDefault(); close(true) }}>
            {dialog.message && <p className="text-sm text-slate-600">{dialog.message}</p>}
            {dialog.input && (
              <div className="mt-4">
                <label className="label" htmlFor="dlg-input">{dialog.input.label}</label>
                <textarea id="dlg-input" className="input min-h-20" placeholder={dialog.input.placeholder} value={value} onChange={(e) => setValue(e.target.value)} autoFocus maxLength={500} />
              </div>
            )}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" className="btn btn-secondary" onClick={() => close(false)}>{dialog.cancelText || 'Cancel'}</button>
              <button type="submit" className={`btn ${dialog.tone === 'danger' ? 'btn-danger' : 'btn-primary'}`} disabled={dialog.input?.required && !value.trim()}>{dialog.confirmText || 'Confirm'}</button>
            </div>
          </form>
        )}
      </Modal>
    </UIContext.Provider>
  )
}

export const useUI = () => useContext(UIContext)
