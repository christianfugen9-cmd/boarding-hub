import { Component, lazy } from 'react'

const RELOAD_KEY = 'bh_chunk_reload'
const isChunkError = (e) => /dynamically imported module|Importing a module script failed|Failed to fetch|ChunkLoadError|error loading dynamically/i.test(String(e?.message || e))

/** lazy() that reloads the page once if a code chunk is missing (e.g. right after a new deploy). */
export const lazyWithReload = (loader) =>
  lazy(() =>
    loader()
      .then((m) => { sessionStorage.removeItem(RELOAD_KEY); return m })
      .catch((e) => {
        if (isChunkError(e) && !sessionStorage.getItem(RELOAD_KEY)) {
          sessionStorage.setItem(RELOAD_KEY, '1')
          location.reload()
          return new Promise(() => {})
        }
        throw e
      }),
  )

/** Shows a friendly recovery screen instead of a blank page if rendering crashes. */
export class ErrorBoundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error) { console.error(error) }
  render() {
    if (!this.state.error) return this.props.children
    const offline = typeof navigator !== 'undefined' && !navigator.onLine
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="card max-w-md p-8 text-center">
          <h1 className="text-lg font-bold">{offline ? "You're offline" : 'Something went wrong'}</h1>
          <p className="mt-2 text-sm text-slate-600">
            {offline ? 'Reconnect to the internet, then reload.' : 'The app may have just been updated. Reloading usually fixes this.'}
          </p>
          <button className="btn btn-primary mt-6" onClick={() => { sessionStorage.removeItem(RELOAD_KEY); location.reload() }}>Reload</button>
        </div>
      </div>
    )
  }
}
