import { savePlace, takeStart } from '../lib/place'
import { useMemo, useState } from 'react'
import { lastNDays, todayKey, addDays, shortLabel, parseKey } from '../lib/dates'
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
import { makePlan } from '../lib/plan'
import { BarChart, LineChart } from '../components/charts'
import { ScaleIcon, FlameIcon, StepsIcon, DumbbellIcon, DropIcon } from '../components/TrendIcons'
import MonthCal from '../components/trends/MonthCal'
import { capFor, isPlanDay, normalizeMealPlan, MEAL_PLAN } from '../lib/mealPlan'
import WeightDetail, { ALCOHOL_MARK } from '../components/weight/WeightDetail'
import { nextDayChange } from '../lib/weightAnalysis'
import { periodAllowance, planGapLabel } from '../lib/insights'
import { useCountUp } from '../hooks/useCountUp'
import { burnByDay, COUNT_STEP_KCAL, KCAL_PER_STEP } from '../lib/burn'
import { isDrink } from '../lib/drinks'
import styles from './Trends.module.css'

const RANGES = [
  { key: 7, label: 'Week' },
  { key: 30, label: 'Month' },
  { key: 90, label: '3 Months' }
]

const fmt = (n, digits = 0) =>
  n == null ? '—' : n.toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: digits })

// "Sun 13" — short day label for header readouts
const dayLabel = (key) =>
  key === todayKey() ? 'Today' : parseKey(key).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' })

// Pill colours follow one rule: 'good' (mint/accent) = target met, 'warn' = needs attention, none = just info
function Chip({ label, value, tone }) {
  return (
    <div className={`${styles.chip} ${tone ? styles[tone] : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

// Card header: icon square + title (+ small subtitle) on the left, live readout on the right
function CardHead({ icon, tint, title, sub, readout }) {
  return (
    <div className={styles.head}>
      <span className={`${styles.icon} ${styles['icon_' + tint]}`}>{icon}</span>
      <div className={styles.headText}>
        <h2>{title}</h2>
        {sub && <small>{sub}</small>}
      </div>
      {readout && <p className={styles.headRead}>{readout}</p>}
    </div>
  )
}

// Latest day (up to today) that has a value — used as the default readout
function latestIndex(values) {
  for (let i = values.length - 1; i >= 0; i--) if (values[i] != null) return i
  return null
}

export default function Trends({ data }) {
  const { settings, foodLogs, weights, steps, alcohol, gym, dayMeta = [] } = data
  const [range, setRangeRaw] = useState(7)
  const [sel, setSelAll] = useState({}) // selected day index per chart
  const [weightOpen, setWeightOpenState] = useState(() => takeStart('weight') === 'trends')
  const setWeightOpen = (open) => {
    setWeightOpenState(open)
    savePlace({ weight: open ? 'trends' : null, weightScroll: 0 })
  }
  const setRange = (r) => {
    setRangeRaw(r)
    setSelAll({})
  }
  const selFor = (name) => sel[name] ?? null
  const onSel = (name) => (i) => setSelAll((s) => ({ ...s, [name]: i }))

  const today = todayKey()
  const days = useMemo(() => lastNDays(range), [range])
  const calMap = useMemo(() => caloriesByDay(foodLogs), [foodLogs])
  const wMap = useMemo(() => lowestWeightByDay(weights), [weights])
  const sMap = useMemo(() => stepsByDay(steps), [steps])
  const aMap = useMemo(() => alcoholByDay(alcohol), [alcohol])
  const gMap = useMemo(() => gymByDay(gym), [gym])
  const metaMap = useMemo(() => dayMetaByDay(dayMeta), [dayMeta])

  const calVals = days.map((d) => calMap[d] ?? null)
  const wVals = days.map((d) => wMap[d] ?? null)
  const sVals = days.map((d) => sMap[d] ?? null)
  // Burned: gym session 1, gym session 2 (and more), steps — stacked, separate from food
  const bMap = useMemo(() => burnByDay(gym, steps), [gym, steps])
  const gymVals = days.map((d) => (bMap[d] ? bMap[d].total : null))
  const burnStacks = days.map((d) =>
    bMap[d]
      ? [
          { v: bMap[d].s1, color: 'var(--accent-2)' },
          { v: bMap[d].s2 + bMap[d].more, color: 'var(--accent-2)', opacity: 0.55 },
          { v: bMap[d].steps, color: 'var(--accent)', opacity: 0.75 }
        ]
      : null
  )

  // ---- Weight: past range + the same number of days ahead, so the plan is visible
  const plan = makePlan(data.settings.plan)
  const planOn = !plan.hidden
  const wDays = useMemo(
    () => (planOn ? [...days, ...Array.from({ length: range }, (_, i) => addDays(todayKey(), i + 1))] : days),
    [days, range, planOn]
  )
  const wChartVals = wDays.map((d) => wMap[d] ?? null)
  const avgVals = useMemo(
    () => rollingWeight(wMap, wDays).map((v, i) => (wDays[i] <= today ? v : null)),
    [wMap, wDays, today]
  )
  const planVals = wDays.map((d) => (planOn ? plan.plannedWeight(d) : null))
  // plan band, widened on period days (and the 3 after) so water weight doesn't read as "behind"
  const bandVals = wDays.map((d) => {
    const b = planOn ? plan.planBand(d) : null
    const room = periodAllowance(metaMap, d).band
    return b && room ? { ...b, hi: b.hi + room } : b
  })
  // badges under the weight line: alcohol first (🍷), then day tags
  const markVals = wDays.map((d) => [
    ...(aMap[d] === false ? [ALCOHOL_MARK] : []),
    ...(metaMap[d]?.tags ?? []).map((t) => tagByKey[t]).filter(Boolean)
  ])
  const todayIdx = wDays.indexOf(today)

  const wPts = wVals.filter((v) => v != null)
  const [latestAvg, avgWeekAgo] = rollingWeight(wMap, [today, addDays(today, -7)])
  const weekChange = latestAvg != null && avgWeekAgo != null ? latestAvg - avgWeekAgo : null
  const heroAvg = useCountUp(latestAvg, { from: latestAvg != null ? latestAvg + 1.5 : 0, decimals: 1 })
  const goalDate = plan.goalDate
  const planToday = planOn ? plan.plannedWeight(today) : null
  const gap = latestAvg != null && planToday != null ? latestAvg - planToday : null
  const gapL = planGapLabel(gap, periodAllowance(metaMap, today))
  const vsPlan = { value: gapL.text === 'on plan' ? 'On track' : gapL.text, tone: gapL.tone }

  // Weight readout line (selected day, or today by default)
  const wi = selFor('weight') ?? todayIdx
  const wParts = []
  if (wi != null && wi >= 0) {
    wParts.push(wChartVals[wi] == null ? 'no weigh-in' : `weighed ${fmt(wChartVals[wi], 1)}`)
    if (avgVals[wi] != null) wParts.push(`avg ${fmt(avgVals[wi], 1)}`)
    if (planVals[wi] != null) wParts.push(`plan ${fmt(planVals[wi], 1)}`)
    if (aMap[wDays[wi]] === false) {
      const c = nextDayChange(wMap, wDays[wi])
      wParts.push(`🍷 alcohol${c != null ? ` · next day ${c > 0 ? '+' : c < 0 ? '−' : '±'}${Math.abs(c).toFixed(1)} kg` : ''}`)
    }
    const tagMarks = markVals[wi]?.filter((m) => m.key !== 'alcohol') ?? []
    if (tagMarks.length) wParts.push(tagMarks.map((m) => `${m.emoji} ${m.label}`).join(', '))
  }

  // ---- Calories (today is still in progress, so averages skip it)
  const calDoneDays = days.filter((d) => d !== today && calMap[d] != null)
  const calDone = calDoneDays.map((d) => calMap[d])
  // within the cap: 1,300 on meal-plan days, your normal cap otherwise
  const within = calDoneDays.filter((d) => calMap[d] <= capFor(d, settings, foodLogs)).length
  const planOnNow = normalizeMealPlan(settings.meal_plan).on || days.some((d) => isPlanDay(d, settings, foodLogs))

  // ---- Steps
  const sPts = sVals.filter((v) => v != null)
  const goalDays = sPts.filter((v) => v >= settings.step_goal).length

  // ---- Gym (burned kcal is independent of food calories)
  const gymGoal = settings.gym_goal ?? 4
  const gymDays = days.filter((d) => gMap[d]).length
  const gymSessions = days.reduce((n, d) => n + (gMap[d]?.sessions ?? 0), 0)
  const drinksInRange = foodLogs.filter((f) => isDrink(f) && f.log_date >= days[0] && f.log_date <= today)
  // Month calendars: drinks per day, and a long date for the tapped day
  const drinkDays = useMemo(() => {
    const m = {}
    for (const f of foodLogs) {
      if (!isDrink(f)) continue
      const d = (m[f.log_date] ??= { n: 0, kcal: 0 })
      d.n++
      d.kcal += f.kcal ?? 0
    }
    return m
  }, [foodLogs])
  const longDay = (k) => parseKey(k).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
  const stepGoal = settings.step_goal || 1
  const stepTone = (v) => (!v ? null : v < stepGoal * 0.5 ? 'l1' : v < stepGoal ? 'l2' : v < stepGoal * 1.5 ? 'l3' : 'l4')
  const burnDays = days.filter((d) => d <= today && bMap[d]?.total > 0)
  const avgBurn = burnDays.length ? burnDays.reduce((n, d) => n + bMap[d].total, 0) / burnDays.length : 0
  // "≈580 · gym 200 + 180 · steps 200"
  const burnReadout = (d) => {
    const b = bMap[d]
    if (!b) return '—'
    const gymPart = b.list.length ? `gym ${b.list.map((k) => (k == null ? '?' : fmt(k))).join(' + ')}` : null
    return [`≈${fmt(b.total)}`, gymPart, b.steps ? `steps ${fmt(b.steps)}` : null].filter(Boolean).join(' · ')
  }
  const gymPerWeek = (gymDays / days.length) * 7

  // ---- Alcohol
  const freeInRange = days.filter((d) => aMap[d] === true).length
  const slipsInRange = days.filter((d) => aMap[d] === false).length

  // Header readout for a bar chart: selected day, else the latest logged day
  const readout = (name, values, format) => {
    const i = selFor(name) ?? latestIndex(values)
    if (i == null) return null
    return (
      <>
        <span>{dayLabel(days[i])}</span> · {values[i] == null ? '—' : format(values[i], i)}
      </>
    )
  }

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
        <CardHead
          icon={<ScaleIcon />}
          tint="b"
          title="Weight"
          readout={
            <button className={styles.openBtn} onClick={() => setWeightOpen(true)}>
              Deeper look ›
            </button>
          }
        />
        {/* Hero: the number that matters, big; the chart gives it context */}
        <div className={styles.hero}>
          <div className={styles.heroNum}>
            <span className={styles.heroValue}>{heroAvg != null ? fmt(heroAvg, 1) : '—'}</span>
            <span className={styles.heroUnit}>kg</span>
          </div>
          <div className={styles.heroFacts}>
            <span>7-day average</span>
            {weekChange != null && (
              <span className={weekChange < -0.05 ? styles.heroGood : ''}>
                {Math.abs(weekChange) < 0.05 ? 'steady this week' : `${weekChange > 0 ? '+' : '−'}${fmt(Math.abs(weekChange), 1)} kg this week`}
              </span>
            )}
            {vsPlan.tone && <span className={vsPlan.tone === 'good' ? styles.heroGood : styles.heroWarn}>{vsPlan.value}</span>}
          </div>
        </div>
        <p className={styles.legend}>
          <span><i />7-day average</span>
          {planOn && <span><i className={styles.dash} />plan{goalDate ? ` · ${plan.goalWeight} kg ≈ ${shortLabel(goalDate)}` : ''}</span>}
          <span><i className={styles.faded} />daily weigh-ins</span>
        </p>
        <p className={styles.readout}>
          {wi != null && wi >= 0 && (
            <>
              <strong>{dayLabel(wDays[wi])}</strong> · {wParts.join(' · ')}
            </>
          )}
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
          sel={selFor('weight')}
          onSel={onSel('weight')}
        />
        <div className={styles.chips}>
          <Chip label="Lowest" value={wPts.length ? `${fmt(Math.min(...wPts), 1)} kg` : '—'} />
          {planOn ? (
            <>
              <Chip label="Plan today" value={planToday != null ? `${fmt(planToday, 1)} kg` : '—'} />
              <Chip label={`${plan.goalWeight} kg by`} value={goalDate ? shortLabel(goalDate) : '—'} />
            </>
          ) : (
            <>
              <Chip label="Highest" value={wPts.length ? `${fmt(Math.max(...wPts), 1)} kg` : '—'} />
              <Chip label="Weigh-ins" value={wPts.length} />
            </>
          )}
        </div>
      </section>

      <section className={styles.card}>
        <CardHead
          icon={<FlameIcon />}
          tint="a"
          title="Calories"
          sub={planOnNow ? `cap ${fmt(settings.calorie_cap)} · ${fmt(MEAL_PLAN.targets.kcal)} on plan days` : `cap ${fmt(settings.calorie_cap)}`}
          readout={readout('cal', calVals, (v) => `${fmt(v)} kcal`)}
        />
        <BarChart
          days={days}
          values={calVals}
          target={settings.calorie_cap}
          overIsBad
          color="var(--accent)"
          sel={selFor('cal')}
          onSel={onSel('cal')}
        />
        <div className={styles.chips}>
          <Chip label="Daily avg" value={fmt(average(calDone))} />
          <Chip
            label="Within cap"
            value={`${within}/${calDone.length} days`}
            tone={calDone.length && within === calDone.length ? 'good' : null}
          />
          <Chip label="Days logged" value={`${calDone.length}`} />
        </div>
      </section>

      <section className={styles.card}>
        <CardHead
          icon={<StepsIcon />}
          tint="b"
          title="Steps"
          sub={`goal ${fmt(settings.step_goal)}`}
          readout={readout('steps', sVals, (v) => `${fmt(v)} · ≈${fmt(Math.round(v * KCAL_PER_STEP))} kcal`)}
        />
        <BarChart
          days={days}
          values={sVals}
          target={settings.step_goal}
          dimBelow
          color="var(--accent-2)"
          sel={selFor('steps')}
          onSel={onSel('steps')}
        />
        <div className={styles.chips}>
          <Chip
            label="Daily avg"
            value={sPts.length ? `${fmt(average(sPts))} · ≈${fmt(Math.round(average(sPts) * KCAL_PER_STEP))} kcal` : '—'}
          />
          <Chip label="Goal hit" value={`${goalDays} days`} tone={goalDays ? 'good' : null} />
          <Chip label="Best day" value={sPts.length ? fmt(Math.max(...sPts)) : '—'} />
        </div>
        <MonthCal
          label="Steps by day"
          cell={(k) => ({ tone: stepTone(sMap[k]) })}
          detail={(k) =>
            `${longDay(k)} · ${sMap[k] ? `${fmt(sMap[k])} steps · ≈${fmt(Math.round(sMap[k] * KCAL_PER_STEP))} kcal` : 'no steps logged'}`
          }
          summary={(keys) => {
            const st = keys.map((k) => sMap[k]).filter((v) => v > 0)
            const hit = st.filter((v) => v >= stepGoal).length
            return `avg ${st.length ? fmt(average(st)) : '—'} steps · goal hit ${hit} ${hit === 1 ? 'day' : 'days'}`
          }}
          legend={
            <>
              <span><b style={{ background: 'color-mix(in srgb, var(--accent-2) 14%, transparent)' }} />under half</span>
              <span><b style={{ background: 'color-mix(in srgb, var(--accent-2) 30%, transparent)' }} />close</span>
              <span><b style={{ background: 'color-mix(in srgb, var(--accent-2) 55%, transparent)' }} />goal hit</span>
              <span><b style={{ background: 'var(--accent-2)' }} />1.5× goal</span>
            </>
          }
        />
      </section>

      <section className={styles.card}>
        <CardHead
          icon={<DumbbellIcon />}
          tint="b"
          title="Burned"
          readout={readout('gym', gymVals, (v, i) => burnReadout(days[i]))}
        />
        <p className={styles.legend}>
          <span><b className={styles.dotGym1} />Gym 1</span>
          <span><b className={styles.dotGym2} />Gym 2</span>
          {COUNT_STEP_KCAL && <span><b className={styles.dotSteps} />Steps</span>}
        </p>
        <BarChart
          days={days}
          values={gymVals}
          stacks={burnStacks}
          color="var(--accent-2)"
          markEmpty
          sel={selFor('gym')}
          onSel={onSel('gym')}
        />
        <div className={styles.chips}>
          <Chip label="Avg burned / day" value={avgBurn ? `≈${fmt(avgBurn)}` : '—'} />
          <Chip
            label="Gym days / week"
            value={`${fmt(gymPerWeek, 1)} / ${gymGoal}`}
            tone={gymPerWeek >= gymGoal ? 'good' : null}
          />
          <Chip label="Sessions" value={`${gymSessions}`} />
        </div>
        <MonthCal
          label="Gym by day"
          cell={(k) => {
            const n = bMap[k]?.sessions ?? 0
            return n === 0 ? null : n === 1 ? { tone: 'gym1' } : { tone: 'gym2', mark: String(n) }
          }}
          detail={(k) => {
            const b = bMap[k]
            if (!b?.sessions) return `${longDay(k)} · no gym`
            const kcal = b.s1 + b.s2 + b.more
            return `${longDay(k)} · ${b.sessions} ${b.sessions === 1 ? 'session' : 'sessions'}${kcal ? ` · ${fmt(kcal)} kcal` : ''}`
          }}
          summary={(keys) => {
            const gymDays = keys.filter((k) => bMap[k]?.sessions).length
            const sess = keys.reduce((n, k) => n + (bMap[k]?.sessions ?? 0), 0)
            const kcal = keys.reduce((n, k) => n + (bMap[k] ? bMap[k].s1 + bMap[k].s2 + bMap[k].more : 0), 0)
            return `gym ${gymDays} ${gymDays === 1 ? 'day' : 'days'} · ${sess} ${sess === 1 ? 'session' : 'sessions'}${kcal ? ` · ${fmt(kcal)} kcal burned` : ''}`
          }}
          legend={
            <>
              <span><b style={{ background: 'var(--accent-soft)' }} />1 session</span>
              <span><b style={{ background: 'var(--accent)' }} />2 sessions</span>
              <span><b style={{ background: 'var(--track)' }} />no gym</span>
            </>
          }
        />
      </section>

      <section className={styles.card}>
        <CardHead icon={<DropIcon />} tint="b" title="Alcohol-free" />
        <div className={styles.chips}>
          <Chip
            label="This range"
            value={`${freeInRange}/${days.length} days`}
            tone={freeInRange > 0 && slipsInRange === 0 ? 'good' : null}
          />
          <Chip label="Best streak" value={`${bestAlcoholStreak(aMap)} days`} />
          {drinksInRange.length > 0 ? (
            <Chip
              label="Drinks logged"
              value={`${drinksInRange.length} · ${fmt(drinksInRange.reduce((n, d) => n + d.kcal, 0))} kcal`}
            />
          ) : (
            <Chip label="All time" value={`${Object.values(aMap).filter(Boolean).length} days`} />
          )}
        </div>
        <MonthCal
          label="Alcohol by day"
          cell={(k) =>
            aMap[k] === true
              ? { tone: 'good', mark: '✓' }
              : aMap[k] === false
                ? { tone: 'bad', mark: drinkDays[k]?.n ? String(drinkDays[k].n) : '•' }
                : null
          }
          detail={(k) =>
            aMap[k] === true
              ? `${longDay(k)} · alcohol-free`
              : aMap[k] === false
                ? `${longDay(k)} · had a drink${drinkDays[k]?.n ? ` · ${drinkDays[k].n} logged, ${fmt(drinkDays[k].kcal)} kcal` : ''}`
                : `${longDay(k)} · not marked`
          }
          summary={(keys) => {
            const free = keys.filter((k) => aMap[k] === true).length
            const drank = keys.filter((k) => aMap[k] === false).length
            const n = keys.reduce((t, k) => t + (drinkDays[k]?.n ?? 0), 0)
            return `${free} alcohol-free · ${drank} drinking ${drank === 1 ? 'day' : 'days'}${n ? ` · ${n} drinks logged` : ''}`
          }}
          legend={
            <>
              <span><b style={{ background: 'var(--accent-2-soft)' }} />alcohol-free</span>
              <span><b style={{ background: 'var(--danger-soft)' }} />had a drink (number = drinks)</span>
              <span><b style={{ background: 'var(--track)' }} />not marked</span>
            </>
          }
        />
      </section>
      {weightOpen && (
        <WeightDetail
          wMap={wMap}
          aMap={aMap}
          metaMap={metaMap}
          gMap={gMap}
          planSpec={data.settings.plan}
          burnData={data}
          onRedraw={(p) => data.updateSettings({ plan: p })}
          onClose={() => setWeightOpen(false)}
        />
      )}
    </div>
  )
}
