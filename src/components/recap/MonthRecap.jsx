import { useMemo, useState } from 'react'
import Modal from '../Modal'
import { buildMonth, lastMonthStart, prevMonth, nextMonth, monthName, markMonthRecapSeen, monthRecapIsNew } from '../../lib/monthRecap'
import { todayKey, shortLabel } from '../../lib/dates'
import styles from './MonthRecap.module.css'
import { Calendar, ChevronRight } from '../Icons'

const n = (v) => (v == null ? '—' : v.toLocaleString('en-IN'))
const sgn = (v) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v).toFixed(1)}`

// One quiet screen for a month. Arrows to look at earlier months.
export default function MonthRecap({ data, onClose }) {
  const today = todayKey()
  const [start, setStart] = useState(() => {
    const s = lastMonthStart(today)
    markMonthRecapSeen(s)
    return s
  })
  const r = useMemo(() => buildMonth(data, start, today), [data, start, today])
  const canNext = nextMonth(start) <= lastMonthStart(today)

  return (
    <Modal title="Monthly recap" onClose={onClose}>
      <div className={styles.nav}>
        <button onClick={() => setStart(prevMonth(start))} aria-label="Earlier month">
          ‹
        </button>
        <h3>{monthName(start, true)}</h3>
        <button onClick={() => canNext && setStart(nextMonth(start))} disabled={!canNext} aria-label="Later month">
          ›
        </button>
      </div>

      {r.empty ? (
        <p className={styles.empty}>Nothing logged this month.</p>
      ) : (
        <>
          <div className={styles.hero}>
            {r.change != null ? (
              <>
                <span className={styles.heroValue}>{sgn(r.change)}</span>
                <span className={styles.heroUnit}>kg</span>
              </>
            ) : (
              <span className={styles.heroValue}>{r.avgEnd != null ? r.avgEnd.toFixed(1) : '—'}</span>
            )}
          </div>
          <p className={styles.heroSub}>
            {r.change != null
              ? `7-day average${r.avgEnd != null ? `, ending at ${r.avgEnd.toFixed(1)} kg` : ''}`
              : 'Not enough weigh-ins to show a change'}
          </p>

          <div className={styles.grid}>
            <div>
              <span>Average eaten</span>
              <strong>{r.avgKcal != null ? `${n(r.avgKcal)} kcal` : '—'}</strong>
              <small>{r.loggedFoodDays ? `${r.withinCap} of ${r.loggedFoodDays} days within cap` : 'no food logged'}</small>
            </div>
            <div>
              <span>Gym</span>
              <strong>{r.gymDays} {r.gymDays === 1 ? 'day' : 'days'}</strong>
              <small>&nbsp;</small>
            </div>
            <div>
              <span>Steps</span>
              <strong>{r.avgSteps != null ? `${n(r.avgSteps)} a day` : '—'}</strong>
              <small>on days you logged</small>
            </div>
            <div>
              <span>Alcohol-free</span>
              <strong>{r.checkins ? `${r.free} of ${r.checkins}` : '—'}</strong>
              <small>check-ins</small>
            </div>
            <div>
              <span>Weigh-ins</span>
              <strong>{r.weighIns}</strong>
              <small>{r.low != null ? `lowest ${r.low.toFixed(1)} kg` : '\u00a0'}</small>
            </div>
          </div>

          {r.proud && (
            <div className={styles.proud}>
              <p className={styles.proudKicker}>🫙 From your Proud diary · {shortLabel(r.proud.log_date)}</p>
              <p className={styles.proudBody}>{r.proud.body}</p>
            </div>
          )}
        </>
      )}
    </Modal>
  )
}

// "Your November is ready" — on Today for the first 5 days of a month, until opened
export function MonthRecapBanner({ onOpen }) {
  if (!monthRecapIsNew()) return null
  return (
    <button className={styles.banner} onClick={onOpen}>
      <span className={styles.bannerIcon}><Calendar size={20} /></span>
      <span>
        <strong>Your {monthName(lastMonthStart())} is ready</strong>
        <small>A quiet look back at last month</small>
      </span>
      <span className={styles.bannerArrow}><ChevronRight size={18} /></span>
    </button>
  )
}
