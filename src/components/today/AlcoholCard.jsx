import styles from './Today.module.css'
import water from '../../assets/illustrations/water.webp'
import { todayKey, addDays, parseKey, relativeDay } from '../../lib/dates'

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

// 3 weeks of dots, Monday-first, with today in the last row.
function gridDays() {
  const today = todayKey()
  const dow = (parseKey(today).getDay() + 6) % 7 // Monday = 0
  const start = addDays(today, -dow - 14)
  return Array.from({ length: 21 }, (_, i) => addDays(start, i))
}

export default function AlcoholCard({ date, map, streak, best, onSet }) {
  const today = date // the day being viewed (usually today)
  const todayVal = map[today]
  const realToday = todayKey()

  // Tapping a past dot cycles: unset → alcohol-free → slip → unset
  function cycle(key) {
    const v = map[key]
    const next = v === undefined ? true : v === true ? false : null
    onSet(key, next)
  }

  return (
    <section className={`${styles.card} ${styles.tint_water} ${styles.row3}`}>
      <img src={water} alt="" className={styles.cardArt} />
      <div className={styles.rowMid}>
        <p className={styles.alcTitle}>Alcohol-free {relativeDay(date)}?</p>
        <p className={styles.small}>
          {streak} day{streak === 1 ? '' : 's'} alcohol-free · best {best}
        </p>

        {todayVal === undefined && (
          <>
            <button className={styles.pill} onClick={() => onSet(today, true)}>
              ✓ Yes, alcohol-free
            </button>
            <button className={styles.textBtn} onClick={() => onSet(today, false)}>
              I had a drink
            </button>
          </>
        )}
        {todayVal === true && (
          <div className={styles.doneRow}>
            <span className={styles.donePill}>✓ Alcohol-free</span>
            <button className={styles.textBtn} onClick={() => onSet(today, null)}>
              undo
            </button>
          </div>
        )}
        {todayVal === false && (
          <div className={styles.doneRow}>
            <span className={styles.slipPill}>{date === realToday ? 'Fresh start tomorrow' : 'Had a drink'}</span>
            <button className={styles.textBtn} onClick={() => onSet(today, null)}>
              undo
            </button>
          </div>
        )}
      </div>

      <div className={styles.dots}>
        {LETTERS.map((l, i) => (
          <span key={i} className={styles.dotLetter}>
            {l}
          </span>
        ))}
        {gridDays().map((key) => {
          const v = map[key]
          const future = key > realToday
          const cls = [
            styles.dot,
            v === true && styles.dotFree,
            v === false && styles.dotSlip,
            key === today && styles.dotToday,
            future && styles.dotFuture
          ]
            .filter(Boolean)
            .join(' ')
          return (
            <button
              key={key}
              className={cls}
              disabled={future}
              onClick={() => cycle(key)}
              aria-label={`${key}: ${v === true ? 'alcohol-free' : v === false ? 'had a drink' : 'not checked'}`}
            />
          )
        })}
      </div>
    </section>
  )
}
