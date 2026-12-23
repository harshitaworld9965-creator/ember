import { useState } from 'react'
import Modal from '../Modal'
import modal from '../Modal.module.css'
import styles from './Today.module.css'
import { todayKey, addDays, parseKey } from '../../lib/dates'
import { weekStart } from '../../lib/stats'
import dumbbell from '../../assets/illustrations/dumbbell.webp'

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

// Burned calories are shown here only — they never change the food calorie ring.
// restDays: weekdays you don't train (0 = Sunday … 6 = Saturday)
export default function GymCard({ date, gymMap, todaySessions, weekCount, goal, restDays = [0], onAdd, onRemove }) {
  const [open, setOpen] = useState(false)
  const today = todayKey()
  const start = weekStart(date)
  const week = Array.from({ length: 7 }, (_, i) => addDays(start, i))
  const todayKcal = todaySessions.reduce((sum, g) => sum + (g.kcal_burned ?? 0), 0)
  const goalMet = weekCount >= goal
  const isRest = (key) => restDays.includes(parseKey(key).getDay())
  const restToday = isRest(date) && todaySessions.length === 0

  return (
    <section className={`${styles.card} ${styles.tint_gym} ${styles.row3}`}>
      <img src={dumbbell} alt="" className={styles.cardArt} />

      <div className={styles.rowMid}>
        <p className={styles.alcTitle}>Gym</p>
        <p className={styles.small}>
          {weekCount} / {goal} {start === weekStart() ? 'this week' : 'that week'}
          {goalMet ? ' · goal hit 🎉' : ''}
        </p>

        {todaySessions.length > 0 ? (
          <div className={styles.doneRow}>
            <button className={styles.donePill} onClick={() => setOpen(true)}>
              ✓ Trained{todayKcal ? ` · ≈${todayKcal} kcal` : ''}
            </button>
          </div>
        ) : restToday ? (
          <div className={styles.doneRow}>
            <span className={styles.restPill}>🌙 Rest day</span>
            <button className={styles.textBtn} onClick={() => setOpen(true)}>
              trained anyway?
            </button>
          </div>
        ) : (
          <button className={styles.pill} onClick={() => setOpen(true)}>
            + Log workout
          </button>
        )}
      </div>

      <div className={styles.weekDots}>
        {week.map((key, i) => (
          <div key={key} className={styles.weekDay}>
            <span className={styles.dotLetter}>{LETTERS[i]}</span>
            <span
              className={[
                styles.dot,
                gymMap[key] && styles.dotGym,
                !gymMap[key] && isRest(key) && styles.dotRest,
                key === date && styles.dotToday,
                key > today && styles.dotFuture
              ]
                .filter(Boolean)
                .join(' ')}
            />
          </div>
        ))}
      </div>

      {open && (
        <GymSheet
          sessions={todaySessions}
          onClose={() => setOpen(false)}
          onAdd={(kcal) => {
            onAdd(kcal)
            setOpen(false)
          }}
          onRemove={onRemove}
        />
      )}
    </section>
  )
}

export function GymSheet({ sessions, onClose, onAdd, onRemove, title = 'Log a workout' }) {
  const [kcal, setKcal] = useState('')

  return (
    <Modal title={title} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onAdd(kcal ? Number(kcal) : null)
        }}
      >
        <input
          className={modal.field}
          inputMode="numeric"
          placeholder="≈ kcal burned (optional)"
          value={kcal}
          onChange={(e) => setKcal(e.target.value.replace(/[^0-9]/g, ''))}
        />
        <p className={styles.sheetHint}>Rough is fine. This is tracked separately and doesn't change your food calories.</p>
        <button className={modal.primary}>Save workout</button>
      </form>

      {sessions.length > 0 && (
        <>
          <p className={styles.sheetLabel}>Sessions that day</p>
          <ul className={styles.entryList}>
            {sessions.map((g) => (
              <li key={g.id}>
                <span>
                  Session {sessions.indexOf(g) + 1} ·{' '}
                  {new Date(g.logged_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
                </span>
                <strong>{g.kcal_burned != null ? `≈${g.kcal_burned} kcal` : '—'}</strong>
                <button onClick={() => onRemove(g.id)} aria-label="Delete workout">
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Modal>
  )
}
