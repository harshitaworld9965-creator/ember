import { recapIsNew } from '../../lib/recap'
import styles from './Recap.module.css'

// Small "your week is ready" card at the top of Today, on Sundays and Mondays
export default function RecapBanner({ onOpen }) {
  if (!onOpen || !recapIsNew()) return null
  return (
    <button className={styles.banner} onClick={onOpen}>
      <span className={styles.bannerSpark}>✨</span>
      <span>
        <strong>Your week is ready</strong>
        <small>Tap to see your weekly recap</small>
      </span>
      <span className={styles.bannerArrow}>›</span>
    </button>
  )
}
