const url = import.meta.env?.VITE_SUPABASE_URL
const anonKey = import.meta.env?.VITE_SUPABASE_ANON_KEY

export const SUPABASE_URL = url || ''
export const SUPABASE_ANON_KEY = anonKey || ''

/** Demo mode runs entirely in the browser with fictional data. It is NOT a secured backend. */
export const IS_DEMO = !(url && anonKey)
