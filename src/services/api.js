import { IS_DEMO } from '../lib/config'
import * as demo from './demoApi'
import * as live from './supabaseApi'

/** Single data API used by every screen. Same interface for demo and Supabase. */
export const api = IS_DEMO ? demo : live
