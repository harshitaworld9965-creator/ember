import { useState } from 'react'
import { GymSheet } from './GymCard'
import DrinksSheet from './DrinksSheet'
import { drinkSummary } from '../../lib/drinks'
import { Drop, Pill, GlassCheck, Dumbbell, Plus, Minus, Check, Undo, Moon } from '../Icons'
import { todayKey, addDays, parseKey } from '../../lib/dates'
import { weekStart } from '../../lib/stats'
import styles from './Checkins.module.css'

const GLASS = 250 // ml per tap
const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

// Water, meds, alcohol-free and gym as four calm rows in one card.
// A filled icon tile means "done for the day".
export default function CheckinsCard({
  date,
  meta,
  waterGoal,
  onDay, // (patch) => updates water_ml / meds_taken for `date`
  alcMap,
  alcStreak,
  alcBest,
  onAlcohol, // (date, true | false | null)
  gymMap,
  gymSessions,
  gymWeekCount,
  gymGoal,
  restDays = [0],
  onGymAdd,
  onGymRemove,
  drinks // { list, dayLogs, add(drink), removeOne(key), setKcal(key, kcal) } — optional
}) {
  const [gymOpen, setGymOpen] = useState(false)
  const [drinksOpen, setDrinksOpen] = useState(false)
  const today = todayKey()
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart(date), i))

  // ----- water + meds
  const ml = meta?.water_ml ?? 0
  const waterFrac = waterGoal > 0 ? Math.min(1, ml / waterGoal) : 0
  const meds = meta?.meds_taken ?? false

  // ----- alcohol
  const alc = alcMap[date]
  const drinkSum = drinkSummary(drinks?.dayLogs ?? [])
  const cycle = (key) => {
    const v = alcMap[key]
    onAlcohol(key, v === undefined ? true : v === true ? false : null)
  }

  // ----- gym
  const trained = gymSessions.length > 0
  const ordered = [...gymSessions].sort((a, b) => (a.logged_at < b.logged_at ? -1 : 1))
  const weekSessions = week.reduce((n, k) => n + (gymMap[k]?.sessions ?? 0), 0)
  const isRest = (key) => restDays.includes(parseKey(key).getDay())
  const restToday = isRest(date) && !trained

  return (
    <section className={styles.card} aria-label="Check-ins">
      <h2 className={styles.title}>Check-ins</h2>

      {/* Water */}
      <div className={styles.row}>
        <span className={`${styles.tile} ${waterFrac >= 1 ? styles.tileDone : ''}`}>
          <Drop />
        </span>
        <div className={styles.text}>
          <strong>Water</strong>
          <small>
            {(ml / 1000).toLocaleString('en-IN', { maximumFractionDigits: 2 })} of {waterGoal / 1000} L
          </small>
          <span className={styles.bar}>
            <span style={{ width: `${waterFrac * 100}%` }} />
          </span>
        </div>
        <div className={styles.actions}>
          {ml > 0 && (
            <button className={styles.icon} onClick={() => onDay({ water_ml: Math.max(0, ml - GLASS) })} aria-label="Remove a glass">
              <Minus size={16} />
            </button>
          )}
          <button className={styles.soft} onClick={() => onDay({ water_ml: ml + GLASS })}>
            <Plus size={16} /> Glass
          </button>
        </div>
      </div>

      {/* Meds */}
      <div className={styles.row}>
        <span className={`${styles.tile} ${meds ? styles.tileDone : ''}`}>
          <Pill />
        </span>
        <div className={styles.text}>
          <strong>Meds</strong>
          <small>{meds ? 'Taken' : 'Not yet'}</small>
        </div>
        <button
          className={`${styles.switch} ${meds ? styles.switchOn : ''}`}
          role="switch"
          aria-checked={meds}
          aria-label="Meds taken"
          onClick={() => onDay({ meds_taken: !meds })}
        >
          <span />
        </button>
      </div>

      {/* Alcohol-free */}
      <div className={styles.row}>
        <span className={`${styles.tile} ${alc === true ? styles.tileDone : ''}`}>
          <GlassCheck />
        </span>
        <div className={styles.text}>
          <strong>Alcohol-free</strong>
          <small>
            {alcStreak} day{alcStreak === 1 ? '' : 's'} · best {alcBest}
          </small>
          {alc === false && drinks && (
            <button className={styles.sessions} onClick={() => setDrinksOpen(true)}>
              {drinkSum.count
                ? `${drinkSum.count} ${drinkSum.count === 1 ? 'drink' : 'drinks'} · ${drinkSum.kcal.toLocaleString('en-IN')} kcal`
                : '+ Add what you drank (optional)'}
            </button>
          )}
        </div>
        <div className={styles.actions}>
          {alc === undefined ? (
            <>
              <button className={styles.ghost} onClick={() => onAlcohol(date, false)}>
                Had one
              </button>
              <button className={styles.soft} onClick={() => onAlcohol(date, true)}>
                <Check size={16} /> Yes
              </button>
            </>
          ) : (
            <>
              <span className={alc ? styles.state : styles.stateQuiet}>{alc ? 'Alcohol-free' : 'Had a drink'}</span>
              <button className={styles.icon} onClick={() => onAlcohol(date, null)} aria-label="Undo alcohol check-in">
                <Undo size={16} />
              </button>
            </>
          )}
        </div>
        <span className={styles.week}>
          {week.map((key, i) => {
            const v = alcMap[key]
            return (
              <button
                key={key}
                disabled={key > today}
                onClick={() => cycle(key)}
                className={[
                  styles.day,
                  v === true && styles.dayDone,
                  v === false && styles.daySlip,
                  key === date && styles.dayNow
                ]
                  .filter(Boolean)
                  .join(' ')}
                aria-label={`${key}: ${v === true ? 'alcohol-free' : v === false ? 'had a drink' : 'not checked'}. Tap to change.`}
              >
                {LETTERS[i]}
              </button>
            )
          })}
        </span>
      </div>

      {/* Gym: each session on its own, and a clear way to add another */}
      <div className={styles.row}>
        <span className={`${styles.tile} ${trained ? styles.tileDone : ''}`}>{restToday ? <Moon /> : <Dumbbell />}</span>
        <div className={styles.text}>
          <strong>Gym</strong>
          {trained ? (
            <button className={styles.sessions} onClick={() => setGymOpen(true)} aria-label="See or change gym sessions">
              {ordered.map((g, i) => (
                <span key={g.id}>
                  {i > 0 && ' · '}
                  {ordered.length > 1 ? `Session ${i + 1}` : 'Done'} {g.kcal_burned != null ? `≈${g.kcal_burned}` : ''}
                </span>
              ))}
            </button>
          ) : (
            <small>
              {gymWeekCount} of {gymGoal} days this week{restToday ? ' · rest day' : ''}
            </small>
          )}
          {trained && (
            <small>
              {gymWeekCount} of {gymGoal} days · {weekSessions} {weekSessions === 1 ? 'session' : 'sessions'} this week
            </small>
          )}
        </div>
        <div className={styles.actions}>
          <button className={trained || restToday ? styles.ghostSoft : styles.soft} onClick={() => setGymOpen(true)}>
            <Plus size={16} /> {trained ? (gymSessions.length === 1 ? '2nd session' : 'Another') : 'Log'}
          </button>
        </div>
        <span className={styles.week}>
          {week.map((key, i) => (
            <span
              key={key}
              className={[
                styles.day,
                gymMap[key] && styles.dayDone,
                !gymMap[key] && isRest(key) && styles.dayRest,
                key === date && styles.dayNow
              ]
                .filter(Boolean)
                .join(' ')}
              title={gymMap[key]?.sessions > 1 ? `${gymMap[key].sessions} sessions` : undefined}
            >
              {gymMap[key]?.sessions > 1 ? '2' : LETTERS[i]}
            </span>
          ))}
        </span>
      </div>

      {drinksOpen && drinks && (
        <DrinksSheet
          drinks={drinks.list}
          dayLogs={drinks.dayLogs}
          onAdd={(d) => {
            if (alc !== false) onAlcohol(date, false)
            drinks.add(d)
          }}
          onRemoveOne={drinks.removeOne}
          onSetKcal={drinks.setKcal}
          onClose={() => setDrinksOpen(false)}
        />
      )}

      {gymOpen && (
        <GymSheet
          sessions={ordered}
          title={trained ? `Gym session ${ordered.length + 1}` : 'Log a workout'}
          onClose={() => setGymOpen(false)}
          onAdd={(kcal) => {
            onGymAdd(kcal)
            setGymOpen(false)
          }}
          onRemove={onGymRemove}
        />
      )}
    </section>
  )
}
