import styles from './Today.module.css'
import { CloudRain } from '../Icons'

// Shown at the top of Today when rough-day mode is on
export function RoughBanner({ onOff }) {
  return (
    <section className={styles.roughBanner}>
      <span className={styles.roughIcon}><CloudRain size={20} /></span>
      <div>
        <strong>Rough day mode</strong>
        <p>Today's job is just to get through it. Log one thing if you can, and that counts.</p>
      </div>
      <button onClick={onOff} className={styles.roughOff}>
        Turn off
      </button>
    </section>
  )
}
