import styles from './Today.module.css'

const GLASS = 250 // ml per tap

// Water matters more with lithium (and on gym days). Meds is a single daily tick.
export default function WaterMedsCard({ meta, goal, onChange }) {
  const ml = meta?.water_ml ?? 0
  const meds = meta?.meds_taken ?? false
  const frac = goal > 0 ? Math.min(1, ml / goal) : 0
  const glasses = Math.round(ml / GLASS)

  return (
    <section className={`${styles.card} ${styles.tint_water} ${styles.waterCard}`}>
      <div className={styles.emojiArt} aria-hidden="true">💧</div>
      <div className={styles.rowMid}>
        <p className={styles.small}>Water</p>
        <p className={styles.waterNums}>
          <strong>{(ml / 1000).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</strong> / {goal / 1000} L
          <span> · {glasses} glass{glasses === 1 ? '' : 'es'}</span>
        </p>
        <div className={styles.bar}>
          <div className={`${styles.barFill} ${styles.waterFill}`} style={{ width: `${frac * 100}%` }} />
        </div>
        <div className={styles.waterBtns}>
          <button className={styles.pill} onClick={() => onChange({ water_ml: ml + GLASS })}>
            + Glass
          </button>
          {ml > 0 && (
            <button className={styles.textBtn} onClick={() => onChange({ water_ml: Math.max(0, ml - GLASS) })}>
              undo
            </button>
          )}
        </div>
      </div>
      <button
        className={`${styles.medsBtn} ${meds ? styles.medsOn : ''}`}
        onClick={() => onChange({ meds_taken: !meds })}
        aria-pressed={meds}
      >
        <span className={styles.medsIcon}>💊</span>
        <span>{meds ? 'Meds taken ✓' : 'Meds taken?'}</span>
      </button>
    </section>
  )
}
