import { useState } from 'react'
import { todayKey, addDays, parseKey } from '../../lib/dates'
import { atTime, formatDuration, hoursBetween, overlapsAny, timeLabel, dayOf } from '../../lib/care/sleep'
import styles from './Care.module.css'

// One chunk of sleep: which day you woke up, then two times with am/pm.
// If "fell asleep" is later than "woke up" (11 pm → 7 am), it means the night before.
export default function SleepForm({ sleep, onSave, day: fixedDay, onCancel }) {
  const today = todayKey()
  const [day, setDay] = useState(fixedDay || today)
  const [picking, setPicking] = useState(false)
  const [from, setFrom] = useState('23:00')
  const [to, setTo] = useState('07:00')
  const [error, setError] = useState('')

  const quick = [
    { key: today, label: 'Today' },
    { key: addDays(today, -1), label: 'Yesterday' },
    { key: addDays(today, -2), label: '2 days ago' }
  ]

  const end = atTime(day, to)
  let start = atTime(day, from)
  if (start >= end) start = new Date(start.getTime() - 864e5)
  const hours = hoursBetween(start, end)

  function save() {
    if (end > new Date(Date.now() + 60000)) return setError("Wake-up time can't be in the future.")
    if (overlapsAny(sleep, start, end))
      return setError('This overlaps sleep you already logged. Change the times or remove the old one.')
    onSave(start, end)
  }

  const short = (key) =>
    key === today ? 'today' : parseKey(key).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })

  return (
    <div className={styles.form}>
      {!fixedDay && (
        <div className={styles.field}>
          <span className={styles.fieldLabel}>Day you woke up</span>
          <div className={styles.chipRow}>
            {quick.map((q) => (
              <button
                key={q.key}
                type="button"
                className={`${styles.chip} ${day === q.key && !picking ? styles.chipOn : ''}`}
                onClick={() => (setDay(q.key), setPicking(false), setError(''))}
              >
                {q.label}
              </button>
            ))}
            <button type="button" className={`${styles.chip} ${picking ? styles.chipOn : ''}`} onClick={() => setPicking(true)}>
              Pick a date
            </button>
          </div>
          {picking && (
            <input
              className={styles.dateInput}
              type="date"
              value={day}
              max={today}
              onChange={(e) => (e.target.value && setDay(e.target.value), setError(''))}
              aria-label="Day you woke up"
            />
          )}
        </div>
      )}

      <div className={styles.timePair}>
        <TimePick label="Fell asleep" value={from} onChange={(v) => (setFrom(v), setError(''))} />
        <TimePick label="Woke up" value={to} onChange={(v) => (setTo(v), setError(''))} />
      </div>

      <p className={styles.sleepSummary}>
        {timeLabel(start)} {dayOf(start) !== day ? `(${short(dayOf(start))})` : ''} → {timeLabel(end)} ({short(day)}) ·{' '}
        <b>{formatDuration(hours)}</b>
      </p>
      {hours > 14 && !error && <p className={styles.softWarn}>That's a long stretch. Double-check am / pm?</p>}
      {error && <p className={styles.error}>{error}</p>}

      <div className={styles.pair}>
        <button className={styles.btnSoft} onClick={onCancel}>
          Cancel
        </button>
        <button className={styles.btnPrimary} onClick={save}>
          Save
        </button>
      </div>
    </div>
  )
}

// Hour + minutes + am/pm, so there's no 24-hour mix-up. Stores "HH:MM" (24-hour) inside.
function TimePick({ label, value, onChange }) {
  const [h24, m] = value.split(':').map(Number)
  const pm = h24 >= 12
  const h12 = h24 % 12 || 12
  const set = (h, min, isPm) =>
    onChange(`${String((h % 12) + (isPm ? 12 : 0)).padStart(2, '0')}:${String(min).padStart(2, '0')}`)
  const minutes = Array.from({ length: 12 }, (_, i) => i * 5)

  return (
    <div className={styles.timePick} role="group" aria-label={label}>
      <span className={styles.fieldLabel}>{label}</span>
      <div className={styles.timeRow}>
        <select value={h12} onChange={(e) => set(Number(e.target.value), m, pm)} aria-label={`${label} hour`}>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
        <span>:</span>
        <select value={m} onChange={(e) => set(h12, Number(e.target.value), pm)} aria-label={`${label} minutes`}>
          {minutes.map((x) => (
            <option key={x} value={x}>
              {String(x).padStart(2, '0')}
            </option>
          ))}
        </select>
      </div>
      <div className={styles.ampm} role="radiogroup" aria-label={`${label} am or pm`}>
        <button type="button" role="radio" aria-checked={!pm} className={!pm ? styles.ampmOn : ''} onClick={() => set(h12, m, false)}>
          am
        </button>
        <button type="button" role="radio" aria-checked={pm} className={pm ? styles.ampmOn : ''} onClick={() => set(h12, m, true)}>
          pm
        </button>
      </div>
    </div>
  )
}
