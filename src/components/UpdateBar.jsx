import { useRegisterSW } from 'virtual:pwa-register/react'
import styles from '../App.module.css'

// Shows "A new version of Ember is ready" when an update has downloaded.
// Checks for updates every 30 minutes and whenever you come back to the app,
// so the phone never sits on an old version again.
export default function UpdateBar() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      if (!reg) return
      setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {})
      })
    }
  })


  if (!needRefresh) return null
  return (
    <div className={styles.updateBar} role="status">
      <span>✨ A new version of Ember is ready</span>
      <button onClick={() => updateServiceWorker(true)}>Refresh</button>
      <button className={styles.updateLater} onClick={() => setNeedRefresh(false)} aria-label="Later">
        ✕
      </button>
    </div>
  )
}
