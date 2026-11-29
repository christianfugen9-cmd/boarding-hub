import { IMAGE_TYPES, MAX_UPLOAD_MB } from './constants'

export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim())

/** Philippine mobile: 09XXXXXXXXX or +639XXXXXXXXX */
export const isPHMobile = (v) => /^(09|\+639)\d{9}$/.test(String(v).replace(/[\s-]/g, ''))
export const normalizePHMobile = (v) => {
  const s = String(v).replace(/[\s-]/g, '')
  return s.startsWith('+63') ? '0' + s.slice(3) : s
}

export const passwordIssue = (pw) => {
  if (!pw || pw.length < 8) return 'Use at least 8 characters.'
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Include both letters and numbers.'
  return null
}

export const fileIssue = (file, { types = IMAGE_TYPES, maxMb = MAX_UPLOAD_MB } = {}) => {
  if (!file) return null
  if (!types.includes(file.type)) return 'Unsupported file type. Use JPG, PNG or WebP.'
  if (file.size > maxMb * 1024 * 1024) return `File is too large (max ${maxMb} MB).`
  return null
}
