import { useMemo, useState } from 'react'
import { todayKey } from '../../lib/dates'
import styles from './MonthCal.module.css'

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const pad = (n) => String(n).padStart(2, '0')

function monthKeys(ym) {
  const [y, m] = ym.split('-').map(Number)
  const count = new Date(y, m, 0).getDate()
  return Array.from({ length: count }, (_, i) => `${ym}-${pad(i + 1)}`)
}
function shiftMonth(ym, n) {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}
const monthName = (ym) => {
  const [y, m] = ym.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
}

/*
  A calendar for one month, Monday first, with ‹ › to change month.
  cell(key)    → { tone: 'good' | 'bad' | 'l1'…'l4' | null, mark?: string, dots?: number }
  detail(key)  → text shown when a day is tapped
  summary(keys) → line(s) under the title for the shown month (only days up to today)
  legend       → small legend node
*/
export default function MonthCal({ cell, detail, summary, legend, label }) {
  const today = todayKey()
  const thisMonth = today.slice(0, 7)
  const [ym, setYm] = useState(thisMonth)
  const [sel, setSel] = useState(null)
  const keys = useMemo(() => monthKeys(ym), [ym])
  const lead = (new Date(`${ym}-01T12:00:00`).getDay() + 6) % 7 // blanks before the 1st (Monday first)
  const past = keys.filter((k) => k <= today)

  const go = (n) => {
    setYm((v) => shiftMonth(v, n))
    setSel(null)
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.nav}>
        <button onClick={() => go(-1)} aria-label="Previous month">‹</button>
        <strong>{monthName(ym)}</strong>
        <button onClick={() => go(1)} disabled={ym >= thisMonth} aria-label="Next month">›</button>
      </div>
      {summary && <p className={styles.summary}>{summary(past)}</p>}

      <div className={styles.grid} role="grid" aria-label={label}>
        {WEEKDAYS.map((w, i) => (
          <span key={'w' + i} className={styles.wd}>{w}</span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={'b' + i} />
        ))}
        {keys.map((k) => {
          const future = k > today
          const c = future ? {} : cell(k) ?? {}
          return (
            <button
              key={k}
              className={[
                styles.day,
                c.tone ? styles[c.tone] : '',
                future ? styles.future : '',
                k === today ? styles.today : '',
                sel === k ? styles.sel : ''
              ].join(' ')}
              disabled={future}
              onClick={() => setSel(sel === k ? null : k)}
              aria-label={detail ? detail(k) : k}
            >
              <span className={styles.num}>{Number(k.slice(8))}</span>
              {c.mark && <span className={styles.mark}>{c.mark}</span>}
              {c.dots > 0 && (
                <span className={styles.dots}>
                  {Array.from({ length: Math.min(c.dots, 3) }, (_, i) => (
                    <i key={i} />
                  ))}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {sel && detail && <p className={styles.detail}>{detail(sel)}</p>}
      {legend && <div className={styles.legend}>{legend}</div>}
    </div>
  )
}
