import { useMemo, useState } from 'react'
import { lastNDays, todayKey } from '../lib/dates'
import {
  caloriesByDay,
  lowestWeightByDay,
  stepsByDay,
  alcoholByDay,
  average,
  bestAlcoholStreak,
  gymByDay,
  rollingWeight,
  weeklyTrend
} from '../lib/stats'
import { BarChart, LineChart } from '../components/charts'
import styles from './Trends.module.css'

const RANGES = [
  { key: 7, label: 'Week' },
  { key: 30, label: 'Month' },
  { key: 90, label: '3 Months' }
]

const fmt = (n, digits = 0) =>
  n == null ? '—' : n.toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: digits })

function Chip({ label, value, tone }) {
  return (
    <div className={`${styles.chip} ${tone ? styles[tone] : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

export default function Trends({ data }) {
  const { settings, foodLogs, weights, steps, alcohol, gym } = data
  const [range, setRange] = useState(7)

  const days = useMemo(() => lastNDays(range), [range])
  const calMap = useMemo(() => caloriesByDay(foodLogs), [foodLogs])
  const wMap = useMemo(() => lowestWeightByDay(weights), [weights])
  const sMap = useMemo(() => stepsByDay(steps), [steps])
  const aMap = useMemo(() => alcoholByDay(alcohol), [alcohol])
  const gMap = useMemo(() => gymByDay(gym), [gym])

  const calVals = days.map((d) => calMap[d] ?? null)
  const wVals = days.map((d) => wMap[d] ?? null)
  const sVals = days.map((d) => sMap[d] ?? null)

  // Weight summary — the 7-day average smooths out water/salt swings
  const wPts = wVals.filter((v) => v != null)
  const wTrend = rollingWeight(wMap, days)
  const perWeek = weeklyTrend(wTrend, days)
  const latestAvg = [...wTrend].reverse().find((v) => v != null) ?? null

  // Calories summary — today is still in progress, so averages skip it
  const today = todayKey()
  const calDone = days.filter((d) => d !== today && calMap[d] != null).map((d) => calMap[d])
  const within = calDone.filter((v) => v <= settings.calorie_cap).length

  // Steps summary
  const sPts = sVals.filter((v) => v != null)
  const goalDays = sPts.filter((v) => v >= settings.step_goal).length

  // Gym summary (burned kcal is independent of food calories)
  const gymVals = days.map((d) => (gMap[d] ? gMap[d].kcal : null))
  const gymDays = days.filter((d) => gMap[d]).length
  const gymSessions = days.reduce((n, d) => n + (gMap[d]?.sessions ?? 0), 0)
  const burnTotal = days.reduce((n, d) => n + (gMap[d]?.kcal ?? 0), 0)
  const gymPerWeek = (gymDays / days.length) * 7

  // Alcohol summary
  const freeInRange = days.filter((d) => aMap[d] === true).length

  return (
    <div className={styles.page}>
      <header className={styles.full}>
        <h1 className={styles.title}>Trends</h1>
      </header>

      <div className={styles.toggle} role="tablist">
        {RANGES.map((r) => (
          <button
            key={r.key}
            role="tab"
            aria-selected={range === r.key}
            className={range === r.key ? styles.on : ''}
            onClick={() => setRange(r.key)}
          >
            {r.label}
          </button>
        ))}
      </div>

      <section className={styles.card}>
        <h2>⚖️ Weight <span>dots = daily lowest · line = 7-day average</span></h2>
        <LineChart
          days={days}
          values={wVals}
          trend={wTrend}
          color="var(--accent-2)"
          format={(v) => `${fmt(v, 1)} kg`}
        />
        <div className={styles.chips}>
          <Chip label="7-day avg" value={latestAvg != null ? `${fmt(latestAvg, 1)} kg` : '—'} />
          <Chip
            label="Trend / week"
            value={perWeek == null ? '—' : `${perWeek > 0 ? '+' : ''}${fmt(perWeek, 2)} kg`}
            tone={perWeek == null ? null : perWeek <= 0 ? 'good' : 'warn'}
          />
          <Chip label="Lowest" value={wPts.length ? `${fmt(Math.min(...wPts), 1)} kg` : '—'} />
        </div>
      </section>

      <section className={styles.card}>
        <h2>🔥 Calories <span>cap {settings.calorie_cap}</span></h2>
        <BarChart
          days={days}
          values={calVals}
          target={settings.calorie_cap}
          overIsBad
          color="var(--accent)"
          format={(v) => `${fmt(v)} kcal`}
        />
        <div className={styles.chips}>
          <Chip label="Daily avg" value={fmt(average(calDone))} />
          <Chip label="Within cap" value={`${within}/${calDone.length} days`} />
          <Chip label="Days logged" value={`${calDone.length}`} />
        </div>
      </section>

      <section className={styles.card}>
        <h2>👟 Steps <span>goal {fmt(settings.step_goal)}</span></h2>
        <BarChart
          days={days}
          values={sVals}
          target={settings.step_goal}
          color="var(--accent-2)"
          format={(v) => `${fmt(v)} steps`}
        />
        <div className={styles.chips}>
          <Chip label="Daily avg" value={fmt(average(sPts))} />
          <Chip label="Goal hit" value={`${goalDays} days`} tone={goalDays ? 'good' : null} />
          <Chip label="Best day" value={sPts.length ? fmt(Math.max(...sPts)) : '—'} />
        </div>
      </section>

      <section className={styles.card}>
        <h2>🏋️ Gym <span>≈ kcal burned</span></h2>
        <BarChart
          days={days}
          values={gymVals}
          color="var(--accent-2)"
          markEmpty
          format={(v) => (v ? `≈${fmt(v)} kcal burned` : 'trained (no kcal logged)')}
        />
        <div className={styles.chips}>
          <Chip label="Sessions" value={`${gymSessions}`} tone={gymSessions ? 'good' : null} />
          <Chip label="Per week" value={fmt(gymPerWeek, 1)} />
          <Chip label="Total burn" value={burnTotal ? `≈${fmt(burnTotal)}` : '—'} />
        </div>
      </section>

      <section className={styles.card}>
        <h2>💧 Alcohol-free</h2>
        <div className={styles.chips}>
          <Chip label="This range" value={`${freeInRange}/${days.length} days`} tone="good" />
          <Chip label="Best streak" value={`${bestAlcoholStreak(aMap)} days`} />
          <Chip label="All time" value={`${Object.values(aMap).filter(Boolean).length} days`} />
        </div>
      </section>
    </div>
  )
}
