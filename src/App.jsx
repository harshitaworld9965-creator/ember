import { useEffect, useRef, useState } from 'react'
import { savePlace, takeStart } from './lib/place'
import { useAuth } from './hooks/useAuth'
import { useData } from './hooks/useData'
import Login from './components/Login'
import TabBar from './components/TabBar'
import Today from './pages/Today'
import Trends from './pages/Trends'
import Settings from './pages/Settings'
import Care from './pages/Care'
import { useCare } from './hooks/useCare'
import Celebration from './components/celebrate/Celebration'
import Recap from './components/recap/Recap'
import MonthRecap from './components/recap/MonthRecap'
import UndoToast from './components/UndoToast'
import UpdateBar from './components/UpdateBar'
import styles from './App.module.css'

export default function App() {
  const { session, loading: authLoading } = useAuth()
  const data = useData(session)
  // Lumi & Mimi's self-care (sleep, mood, energy, care list), shared with that app
  const care = useCare({ session, onError: (e) => data.reportError?.(e) })
  const TABS = ['today', 'trends', 'care', 'settings']
  const [tab, setTabState] = useState(() => {
    const t = takeStart('tab')
    return TABS.includes(t) ? t : 'today'
  })
  const setTab = (t) => {
    setTabState(t)
    savePlace({ tab: t, scroll: 0, weight: null, weightScroll: 0 })
    window.scrollTo(0, 0)
  }
  // Remember the scroll position, and put it back once after a refresh
  const startScroll = useRef(takeStart('scroll'))
  useEffect(() => {
    let t = null
    const onScroll = () => {
      clearTimeout(t)
      t = setTimeout(() => savePlace({ scroll: Math.round(window.scrollY) }), 150)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  const [recapOpen, setRecapOpen] = useState(false)
  const [monthOpen, setMonthOpen] = useState(false)

  // Apply theme to <html> so the whole page (and body background) switches
  const theme = session ? data.settings.theme : 'sunrise'
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()
  }, [theme])

  const ready = !authLoading && session && !data.loading
  useEffect(() => {
    if (!ready || !startScroll.current) return
    const y = startScroll.current
    startScroll.current = null
    // wait a moment for charts and cards to lay out
    requestAnimationFrame(() => setTimeout(() => window.scrollTo(0, y), 60))
  }, [ready])

  if (authLoading) return <div className={styles.center}>Loading…</div>
  if (!session) return <Login />
  if (data.loading)
    return (
      <div className={styles.center}>
        {data.retrying ? (
          <div className={styles.loadFail}>
            <h1>Still connecting…</h1>
            <p>Supabase is being slow to accept the sign-in. Your data is safe. Ember keeps trying by itself for about 3 minutes, so you can leave this open.</p>
            <small>Try {data.retrying} of 10</small>
          </div>
        ) : (
          'Getting your day ready…'
        )}
      </div>
    )
  if (!data.loaded)
    return (
      <div className={styles.center}>
        <div className={styles.loadFail}>
          <h1>Couldn't load your data</h1>
          <p>Don't worry, everything is still saved in your account. Ember just couldn't reach it right now.</p>
          <button onClick={data.retryLoad}>Try again</button>
          <small>
            If it keeps happening, make sure this device's date and time are set to automatic, then close Ember
            fully and open it again.
          </small>
          <small className={styles.loadErr}>{data.loadError}</small>
        </div>
      </div>
    )

  return (
    <div className={styles.app}>
      <main className={styles.main}>
        {tab === 'today' && (
          <Today
            data={data}
            onOpenRecap={() => setRecapOpen(true)}
            onOpenMonth={() => setMonthOpen(true)}
            onGoSettings={() => setTab('settings')}
          />
        )}
        {tab === 'trends' && <Trends data={data} />}
        {tab === 'care' && <Care data={data} care={care} />}
        {tab === 'settings' && <Settings data={data} care={care} onOpenRecap={() => setRecapOpen(true)} onOpenMonth={() => setMonthOpen(true)} />}
      </main>

      <Celebration data={data} />
      {recapOpen && <Recap data={data} onClose={() => setRecapOpen(false)} />}
      {monthOpen && <MonthRecap data={data} onClose={() => setMonthOpen(false)} />}

      {data.error && (
        <div className={styles.toast} role="alert">
          <span>Couldn't save: {data.error}</span>
          <button onClick={data.clearError} aria-label="Dismiss">✕</button>
        </div>
      )}

      {!data.error && <UndoToast item={data.undo} onDone={data.clearUndo} />}

      <UpdateBar />

      <div className={styles.dockFade} aria-hidden="true" />
      <TabBar tab={tab} onChange={setTab} />
    </div>
  )
}
