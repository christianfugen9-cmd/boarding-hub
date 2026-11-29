import { useCallback, useEffect, useRef, useState } from 'react'

/** Load data with loading/error state and a reload() function. */
export function useAsync(fn, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null })
  const fnRef = useRef(fn)
  fnRef.current = fn
  const seq = useRef(0)

  const reload = useCallback(async ({ silent = false } = {}) => {
    const n = ++seq.current
    if (!silent) setState((s) => ({ ...s, loading: true, error: null }))
    try {
      const data = await fnRef.current()
      if (n === seq.current) setState({ data, loading: false, error: null })
    } catch (e) {
      if (n === seq.current) setState((s) => ({ ...s, loading: false, error: e.message || 'Something went wrong.' }))
    }
  }, [])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { reload() }, deps)
  return { ...state, reload }
}

/** Wrap an async action with busy state + toast feedback. */
export function useAction(toast) {
  const [busy, setBusy] = useState(null)
  const run = useCallback(async (key, fn, success) => {
    setBusy(key)
    try {
      const r = await fn()
      if (success) toast(success, 'success')
      return r ?? true
    } catch (e) {
      toast(e.message || 'Something went wrong.', 'error')
      return false
    } finally {
      setBusy(null)
    }
  }, [toast])
  return { busy, run }
}
