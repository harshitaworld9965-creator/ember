import { lastNDays, parseKey, shortLabel, todayKey } from '../../lib/dates'
import { dayOf, formatDuration, sleepHoursOrNull } from '../../lib/care/sleep'
import styles from './Care.module.css'

// ---------- Mood faces (drawn, so they match Ember's line icons) ----------
// value 1–5: the mouth goes from a frown to a big smile
export function MoodFace({ value, size = 34 }) {
  const curve = { 1: -5, 2: -2.2, 3: 0, 4: 3, 5: 5.5 }[value]
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="13.5" fill="currentColor" opacity="0.16" />
      <circle cx="16" cy="16" r="13.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="11.5" cy="13.5" r="1.6" fill="currentColor" />
      <circle cx="20.5" cy="13.5" r="1.6" fill="currentColor" />
      <path
        d={`M10.5 ${20 - curve / 2} Q16 ${20 + curve} 21.5 ${20 - curve / 2}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  )
}

// ---------- Sleep: one 24-hour row per day ----------
// Pieces of sleep that count for another day (the day you woke up) show lighter.
export function SleepRows({ sleep, days, count, onOpenDay }) {
  const keys = lastNDays(count)
  const thin = count > 7
  const hours = keys.map((k) => sleepHoursOrNull(sleep, days, k))
  const counted = hours.filter((h) => h !== null)
  const avg = counted.length ? counted.reduce((a, b) => a + b, 0) / counted.length : 0
  const none = counted.filter((h) => h === 0).length
  let anyOther = false

  return (
    <>
      <p className={styles.chartNote}>
        {counted.length
          ? `About ${formatDuration(avg)} a day · from ${counted.length} ${counted.length === 1 ? 'day' : 'days'} logged${
              none ? ` (${none} with no sleep)` : ''
            }`
          : 'No sleep logged yet'}
      </p>
      <div className={`${styles.rows} ${thin ? styles.rowsThin : ''}`}>
        {keys.map((k, i) => {
          const start = parseKey(k).getTime()
          const end = start + 864e5
          const segs = sleep
            .map((s) => [Math.max(new Date(s.start).getTime(), start), Math.min(new Date(s.end).getTime(), end), dayOf(s.end) !== k])
            .filter(([a, b]) => b > a)
          if (segs.some((s) => s[2])) anyOther = true
          const label = thin
            ? i % 5 === 0 || i === keys.length - 1
              ? shortLabel(k)
              : ''
            : k === todayKey()
              ? 'Today'
              : parseKey(k).toLocaleDateString('en-IN', { weekday: 'short' })
          return (
            <button key={k} className={styles.dayRow} onClick={() => onOpenDay(k)} aria-label={`Sleep on ${shortLabel(k)}`}>
              <span className={styles.rowLabel}>{label}</span>
              <span className={styles.rowTrack}>
                {segs.map(([a, b, other], j) => (
                  <span
                    key={j}
                    className={other ? styles.otherDay : ''}
                    style={{ left: `${((a - start) / 864e5) * 100}%`, width: `${((b - a) / 864e5) * 100}%` }}
                  />
                ))}
              </span>
              <span className={styles.rowTotal}>
                {hours[i] === 0 ? 'none' : hours[i] ? formatDuration(hours[i]).replace(' min', 'm') : ''}
              </span>
            </button>
          )
        })}
      </div>
      <div className={styles.rowsAxis}>
        <span />
        <span className={styles.ticks}>
          <span>12 am</span>
          <span>6 am</span>
          <span>12 pm</span>
          <span>6 pm</span>
          <span>12 am</span>
        </span>
        <span />
      </div>
      {anyOther && <p className={styles.chartNote}>Lighter bits count for the next day, the day you woke up.</p>}
    </>
  )
}

// ---------- Small bar chart for mood (1–5) or energy (1–3) ----------
export function MiniBars({ label, keys, max, value, tone }) {
  return (
    <div className={styles.mini}>
      <p className={styles.miniLabel}>{label}</p>
      <div className={styles.bars}>
        {keys.map((k) => {
          const v = value(k)
          return (
            <div key={k} className={styles.barCol} title={`${shortLabel(k)}: ${v ?? 'nothing logged'}`}>
              <div
                className={`${styles.bar} ${v ? styles[tone] : styles.barEmpty}`}
                style={{ height: v ? `${(v / max) * 100}%` : '6%' }}
              />
            </div>
          )
        })}
      </div>
      <div className={styles.barAxis}>
        <span>{shortLabel(keys[0])}</span>
        <span>Today</span>
      </div>
    </div>
  )
}
