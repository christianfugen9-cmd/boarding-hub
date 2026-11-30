import { useState } from 'react'
import { ImagePlus, FileImage, X, Eye, Phone, Mail, UserRound } from 'lucide-react'
import { PageLoader, ErrorState, Modal, Spinner } from './ui'
import { api } from '../services/api'
import { useUI } from '../context/UIContext'
import { fileIssue } from '../lib/validation'
import { IMAGE_TYPES, MAX_UPLOAD_MB } from '../lib/constants'

/** Public contact of the property's registered owner (from property_contact / landlord profile). */
export function LandlordContact({ contact, demo = false }) {
  if (!contact) return <p className="text-sm text-slate-500">Landlord contact is not available.</p>
  return (
    <div className="space-y-2">
      <p className="flex items-center gap-2 text-sm font-semibold"><UserRound className="size-4 shrink-0 text-brand-700" />{contact.full_name || 'Landlord'}</p>
      {contact.phone && <a href={`tel:${contact.phone}`} className="btn btn-secondary w-full justify-start" aria-label={`Call ${contact.phone}`}><Phone className="size-4 shrink-0" />{contact.phone}</a>}
      {contact.email && <a href={`mailto:${contact.email}`} className="btn btn-secondary w-full justify-start text-left" aria-label={`Email ${contact.email}`}><Mail className="size-4 shrink-0" /><span className="min-w-0 break-all">{contact.email}</span></a>}
      {!contact.phone && !contact.email && <p className="text-sm text-slate-500">No public contact provided yet.</p>}
      {demo && (contact.phone || contact.email) && <p className="text-xs text-amber-700">Fictional demo contact — for testing only.</p>}
    </div>
  )
}

/** Standard loading / error wrapper around useAsync results. */
export function Loaded({ query, children }) {
  if (query.loading && query.data == null) return <PageLoader />
  if (query.error && query.data == null) return <ErrorState message={query.error} onRetry={query.reload} />
  return children(query.data)
}

export function FileInput({ id, file, onChange, label = 'Choose a photo' }) {
  const [error, setError] = useState('')
  return (
    <div>
      {file ? (
        <div className="flex items-center gap-3 rounded-xl border border-slate-300 px-3.5 py-2.5">
          <FileImage className="size-5 shrink-0 text-brand-700" />
          <span className="flex-1 truncate text-sm">{file.name}</span>
          <button type="button" onClick={() => onChange(null)} aria-label="Remove file" className="grid size-8 place-items-center rounded-lg hover:bg-slate-100"><X className="size-4" /></button>
        </div>
      ) : (
        <label htmlFor={id} className="flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 p-3 text-center text-sm text-slate-600 hover:border-brand-600 hover:bg-brand-50/40 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500">
          <ImagePlus className="size-5 text-brand-700" />{label}
          <span className="text-xs text-slate-400">JPG, PNG or WebP, up to {MAX_UPLOAD_MB} MB</span>
          <input id={id} type="file" accept={IMAGE_TYPES.join(',')} className="sr-only" onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            const issue = fileIssue(f)
            setError(issue || '')
            if (f && !issue) onChange(f)
          }} />
        </label>
      )}
      {error && <p className="mt-1.5 text-xs font-medium text-red-600" role="alert">{error}</p>}
    </div>
  )
}

/** View a private upload (payment proof / maintenance photo) through a short-lived URL. */
export function PrivateImageButton({ bucket, path, label = 'View photo' }) {
  const { toast } = useUI()
  const [url, setUrl] = useState(null)
  const [busy, setBusy] = useState(false)
  if (!path) return null
  const open = async () => {
    setBusy(true)
    try {
      const u = await api.fileUrl(bucket, path)
      if (!u) throw new Error('File is unavailable.')
      setUrl(u)
    } catch (e) { toast(e.message, 'error') } finally { setBusy(false) }
  }
  return (
    <>
      <button type="button" className="btn btn-secondary btn-sm" onClick={open} disabled={busy}>{busy ? <Spinner className="size-4" /> : <Eye className="size-4" />}{label}</button>
      <Modal open={!!url} onClose={() => setUrl(null)} title={label} size="lg">
        <img src={url || ''} alt={label} className="mx-auto max-h-[70vh] rounded-xl" />
      </Modal>
    </>
  )
}

export const Row = ({ label, children }) => (
  <div className="flex items-start justify-between gap-4 py-2.5 text-sm">
    <dt className="text-slate-500">{label}</dt>
    <dd className="text-right font-medium">{children}</dd>
  </div>
)
