export const ROOM_TYPES = {
  single: 'Single room',
  shared: 'Shared room',
  bedspace: 'Bedspace',
  studio: 'Studio-type room',
}

export const AMENITIES = [
  'Wi-Fi', 'Air conditioning', 'Electric fan', 'Private bathroom', 'Shared bathroom',
  'Kitchen access', 'Laundry area', 'Study area', 'CCTV', 'Water included',
  'Electricity included', 'Parking', 'Near school', 'Curfew-free',
]

export const CITIES = ['Dipolog City', 'Dapitan City']

export const PAYMENT_METHODS = {
  cash: 'Cash',
  gcash: 'GCash',
  maya: 'Maya',
  bank_transfer: 'Bank transfer',
}

export const MAINTENANCE_CATEGORIES = {
  water: 'Water',
  electricity: 'Electricity',
  internet: 'Internet',
  furniture: 'Damaged furniture',
  plumbing: 'Plumbing',
  other: 'Other',
}

const S = (label, tone) => ({ label, tone })
export const STATUS = {
  // reservations
  pending: S('Pending', 'amber'),
  approved: S('Approved', 'green'),
  rejected: S('Rejected', 'red'),
  cancelled: S('Cancelled', 'slate'),
  completed: S('Completed', 'blue'),
  expired: S('Expired', 'slate'),
  // tenancy
  active: S('Active', 'green'),
  ended: S('Ended', 'slate'),
  // bills
  unpaid: S('Unpaid', 'amber'),
  partially_paid: S('Partially paid', 'blue'),
  paid: S('Paid', 'green'),
  overdue: S('Overdue', 'red'),
  // payments
  verified: S('Verified', 'green'),
  // maintenance
  in_progress: S('In progress', 'blue'),
  resolved: S('Resolved', 'green'),
  // properties
  published: S('Published', 'green'),
  unpublished: S('Unpublished', 'red'),
  archived: S('Archived', 'slate'),
  // users
  suspended: S('Suspended', 'red'),
}
export const PAYMENT_STATUS_LABEL = { pending: 'Pending verification', verified: 'Verified', rejected: 'Rejected' }
export const PROPERTY_STATUS_LABEL = { pending: 'Pending review' }

export const MAX_UPLOAD_MB = 5
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
