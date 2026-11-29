export const TZ = 'Asia/Manila'

const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 2, minimumFractionDigits: 0 })
export const formatPeso = (n) => peso.format(Number(n) || 0)

export const formatDate = (d, opts = { month: 'short', day: 'numeric', year: 'numeric' }) => {
  if (!d) return '—'
  const date = typeof d === 'string' && d.length === 10 ? new Date(d + 'T00:00:00+08:00') : new Date(d)
  return new Intl.DateTimeFormat('en-PH', { timeZone: TZ, ...opts }).format(date)
}
export const formatDateTime = (d) =>
  formatDate(d, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
export const formatMonth = (d) => formatDate(d, { month: 'long', year: 'numeric' })

/** Today's date in Manila as YYYY-MM-DD. */
export const todayManila = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

export const relativeTime = (d) => {
  const diff = (Date.now() - new Date(d).getTime()) / 1000
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`
  return formatDate(d)
}

/** Bills store unpaid / partially_paid / paid; "overdue" is derived from the due date. */
export const billStatus = (bill) => {
  if (!bill) return 'unpaid'
  if (bill.status !== 'paid' && bill.due_date < todayManila()) return 'overdue'
  return bill.status
}
export const billBalance = (bill) => Math.max(0, Number(bill.amount) - Number(bill.amount_paid || 0))

export const initials = (name = '') =>
  name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || 'BH'
