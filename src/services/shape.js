// Shared, backend-agnostic data shaping used by both the Supabase and demo APIs.

/** Spaces open for NEW reservations: capacity − occupied − approved holds; 0 while under maintenance. */
export const availableOf = (r) => (r.under_maintenance ? 0 : Math.max(0, Number(r.capacity) - Number(r.occupied || 0) - Number(r.held || 0)))

const byRoom = (a, b) => String(a.room_number).localeCompare(String(b.room_number), undefined, { numeric: true })

export function enrichProperty(p, { includeArchived = false } = {}) {
  const allRooms = (p.rooms || []).map((r) => ({ ...r, monthly_rent: Number(r.monthly_rent), available: availableOf(r) })).sort(byRoom)
  const rooms = includeArchived ? allRooms : allRooms.filter((r) => !r.is_archived)
  const active = allRooms.filter((r) => !r.is_archived)
  const images = [...(p.property_images || [])].sort((a, b) => a.sort_order - b.sort_order)
  const rents = active.map((r) => r.monthly_rent)
  const { property_images: _pi, ...rest } = p
  return {
    ...rest,
    amenities: p.amenities || [],
    rooms,
    images,
    cover_url: images[0]?.url || null,
    min_rent: rents.length ? Math.min(...rents) : null,
    max_rent: rents.length ? Math.max(...rents) : null,
    available_spaces: active.reduce((s, r) => s + r.available, 0),
    total_capacity: active.reduce((s, r) => s + Number(r.capacity), 0),
    occupied_spaces: active.reduce((s, r) => s + Number(r.occupied || 0), 0),
    room_types: [...new Set(active.map((r) => r.room_type))],
  }
}

/** filters: { q, city, maxBudget, roomType, availableOnly, amenities[] } */
export function filterProperties(list, f = {}) {
  const q = (f.q || '').trim().toLowerCase()
  const budget = Number(f.maxBudget) || 0
  const amen = f.amenities || []
  return list.filter((p) => {
    if (q && !`${p.name} ${p.address} ${p.city}`.toLowerCase().includes(q)) return false
    if (f.city && p.city !== f.city) return false
    if (amen.length && !amen.every((a) => p.amenities.includes(a))) return false
    const rooms = p.rooms.filter((r) =>
      (!f.roomType || r.room_type === f.roomType) &&
      (!budget || r.monthly_rent <= budget) &&
      (!f.availableOnly || r.available > 0))
    if ((f.roomType || budget || f.availableOnly) && rooms.length === 0) return false
    return true
  })
}

export function sortProperties(list, sort) {
  const l = [...list]
  if (sort === 'price_asc') l.sort((a, b) => (a.min_rent ?? 1e9) - (b.min_rent ?? 1e9))
  else if (sort === 'price_desc') l.sort((a, b) => (b.min_rent ?? 0) - (a.min_rent ?? 0))
  else if (sort === 'available') l.sort((a, b) => b.available_spaces - a.available_spaces)
  else l.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
  return l
}

export const billStatusFrom = (amount, paid) => (paid >= amount ? 'paid' : paid > 0 ? 'partially_paid' : 'unpaid')
