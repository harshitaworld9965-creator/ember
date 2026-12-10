import { useMemo, useState } from 'react'
import { lastNDays, todayKey, addDays, shortLabel } from '../lib/dates'
import {
  caloriesByDay,
  lowestWeightByDay,
  stepsByDay,
  alcoholByDay,
  average,
  bestAlcoholStreak,
  gymByDay,
  rollingWeight,
  dayMetaByDay
} from '../lib/stats'
import { tagByKey } from '../lib/tags'
import { plannedWeight, planBand, planGoalDate } from '../lib/plan'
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
  const { settings, foodLogs, weights, steps, alcohol, gym, dayMeta = [] } = data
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

  // Weight chart shows the past range AND the same number of days ahead,
  // so the dashed plan line is always visible beyond today.
  const today = todayKey()
  const wDays = useMemo(
    () => [...days, ...Array.from({ length: range }, (_, i) => addDays(todayKey(), i + 1))],
    [days, range]
  )
  const wChartVals = wDays.map((d) => wMap[d] ?? null)
  // 7-day average for each day up to today (nothing in the future)
  const avgVals = useMemo(
    () => rollingWeight(wMap, wDays).map((v, i) => (wDays[i] <= today ? v : null)),
    [wMap, wDays, today]
  )
  const planVals = wDays.map((d) => plannedWeight(d))
  // Day tags (period, salty food…) shown as tiny markers on the weight chart
  const metaMap = useMemo(() => dayMetaByDay(dayMeta), [dayMeta])
  const markVals = wDays.map((d) => (metaMap[d]?.tags ?? []).map((t) => tagByKey[t]).filter(Boolean))
  const bandVals = wDays.map((d) => planBand(d))
  const todayIdx = wDays.indexOf(today)

  // Weight summary — the 7-day average (in the pill) smooths out water/salt swings
  const wPts = wVals.filter((v) => v != null)
  const latestAvg = rollingWeight(wMap, [today])[0]
  const goalDate = planGoalDate()

  // "vs plan": today's 7-day average compared with where the plan says you'd be today
  const planToday = plannedWeight(today)
  const gap = latestAvg != null && planToday != null ? latestAvg - planToday : null
  const vsPlan =
    gap == null
      ? { value: '—', tone: null }
      : Math.abs(gap) < 0.1
        ? { value: 'On track', tone: 'good' }
        : gap < 0
          ? { value: `${fmt(-gap, 1)} kg ahead`, tone: 'good' }
          : { value: `${fmt(gap, 1)} kg behind`, tone: 'warn' }

  // Calories summary — today is still in progress, so averages skip it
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
        <h2>⚖️ Weight</h2>
        <p className={styles.legend}>
          <span><i />7-day average</span>
          <span><i className={styles.dash} />plan{goalDate ? ` · 68 kg ≈ ${shortLabel(goalDate)}` : ''}</span>
          <span><b className={styles.dot} />daily weigh-ins</span>
        </p>
        <LineChart
          days={wDays}
          values={wChartVals}
          avg={avgVals}
          plan={planVals}
          band={bandVals}
          marks={markVals}
          todayIndex={todayIdx}
          color="var(--accent-2)"
          planColor="var(--accent)"
          format={(v) => `${fmt(v, 1)} kg`}
        />
        <div className={styles.chips}>
          <Chip label="7-day avg" value={latestAvg != null ? `${fmt(latestAvg, 1)} kg` : '—'} />
          <Chip label="vs plan" value={vsPlan.value} tone={vsPlan.tone} />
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
