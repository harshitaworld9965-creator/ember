import { capFor } from './mealPlan'
// Insights — Ember putting what it sees into plain words.
// Facts only: no advice, no scores. Used by the "This week" line, the pattern cards,
// the Sunday note in the recap, and the what-if sliders.
import { todayKey, addDays, parseKey, shortLabel } from './dates'
import {
  caloriesByDay,
  weightByDay,
  stepsByDay,
  alcoholByDay,
  gymByDay,
  dayMetaByDay,
  rollingWeight,
  weekStart
} from './stats'
import { makePlan, deficitToRate, KCAL_PER_KG, ON_TRACK_KG } from './plan'
import { effectOf, typicalSwing, actualRate, projectedGoalDate, daysSinceFirst } from './weightAnalysis'
import { tagByKey } from './tags'

import { KCAL_PER_STEP } from './burn'
const fmt1 = (n) => n.toFixed(1)
const sgn = (n, d = 1) => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(n).toFixed(d)}`
const nInd = (n) => Math.round(n).toLocaleString('en-IN')
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`

// All the per-day maps in one go (cheap; the pages already build most of these)
export function dayMaps(data) {
  return {
    cal: caloriesByDay(data.foodLogs),
    w: weightByDay(data.weights),
    st: stepsByDay(data.steps),
    a: alcoholByDay(data.alcohol),
    g: gymByDay(data.gym),
    meta: dayMetaByDay(data.dayMeta)
  }
}

const range = (start, end) => {
  const out = []
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d)
  return out
}

// Summary of one week (Mon → end). `end` can be mid-week.
function weekFacts(m, start, end, cap) {
  const days = range(start, end)
  const logged = days.filter((d) => m.cal[d] != null)
  const avgKcal = logged.length ? logged.reduce((s, d) => s + m.cal[d], 0) / logged.length : null
  const stepDays = days.filter((d) => m.st[d] > 0)
  const avgSteps = stepDays.length ? stepDays.reduce((s, d) => s + m.st[d], 0) / stepDays.length : null
  return {
    days: days.length,
    loggedDays: logged.length,
    avgKcal,
    overCap: logged.filter((d) => m.cal[d] > (typeof cap === 'function' ? cap(d) : cap)).length,
    gymDays: days.filter((d) => m.g[d]).length,
    drinkDays: days.filter((d) => m.a[d] === false).length,
    avgSteps,
    weighIns: days.filter((d) => m.w[d] != null).length
  }
}

// ---------- "This week" line (Today) ----------
// Returns short parts to join with " · ", or null when there's nothing to say yet.
export function thisWeekLine(data, today = todayKey()) {
  const m = dayMaps(data)
  const P = makePlan(data.settings.plan)
  const [avgNow, avgWeekAgo] = rollingWeight(m.w, [today, addDays(today, -7)])
  const parts = []

  if (avgNow != null) {
    let s = `avg ${fmt1(avgNow)} kg`
    if (avgWeekAgo != null) {
      const ch = avgNow - avgWeekAgo
      s += Math.abs(ch) < 0.05 ? ', steady' : ch < 0 ? `, down ${fmt1(-ch)} this week` : `, up ${fmt1(ch)} this week`
    }
    parts.push(s)
    const planToday = P.hidden ? null : P.plannedWeight(today)
    if (planToday != null) {
      const l = planGapLabel(avgNow - planToday, periodAllowance(m.meta, today))
      parts.push(l.text.startsWith('on plan') ? l.text : l.text.replace(' behind', ' behind plan').replace(' ahead', ' ahead of plan'))
    }
  }

  const wk = weekFacts(m, weekStart(today), today, (d) => capFor(d, data.settings, data.foodLogs))
  if (wk.gymDays) parts.push(plural(wk.gymDays, 'gym day'))
  if (wk.avgKcal != null && wk.loggedDays >= 2) parts.push(`avg ${nInd(wk.avgKcal)} kcal`)

  return parts.length ? parts : null
}

// ---------- Pattern cards (Today) ----------
// At most one card, the most relevant. Each: { id, emoji, title, body }.
export function patternCard(data, today = todayKey()) {
  const m = dayMaps(data)
  const all = daysSinceFirst(m.w, today)
  const yesterday = addDays(today, -1)
  const cards = []

  // 1. Morning after a drink
  if (m.a[yesterday] === false) {
    const e = effectOf(m.w, all, (d) => m.a[d] === false)
    if (e.n >= 3 && e.avg != null && e.avg > 0.15) {
      cards.push({
        id: 'alcohol',
        emoji: '🍷',
        title: 'Yesterday had a drink',
        body: `After drinking days your morning weigh-in is usually ${sgn(e.avg)} kg${
          e.settleDays ? `, and back down in about ${plural(e.settleDays, 'day')}` : ''
        }. That's water, not fat. The 7-day average is the number to watch.`
      })
    } else {
      cards.push({
        id: 'alcohol',
        emoji: '🍷',
        title: 'Yesterday had a drink',
        body: 'Your weigh-in may sit a little higher for a day or two. That is water moving, not fat. Nothing to fix.'
      })
    }
  }

  // 2. Tagged days that tend to move the scale (period, salty food)
  for (const key of ['period', 'salty']) {
    const tagged = (d) => (m.meta[d]?.tags ?? []).includes(key)
    if (tagged(yesterday) || tagged(today)) {
      const e = effectOf(m.w, all, tagged)
      if (e.n >= 3 && e.avg != null && e.avg > 0.15) {
        const t = tagByKey[key]
        cards.push({
          id: key,
          emoji: t.emoji,
          title: `${t.label} days`,
          body: `On ${t.label.toLowerCase()} days you usually see ${sgn(e.avg)} kg the next morning${
            e.settleDays ? `, settling in about ${plural(e.settleDays, 'day')}` : ''
          }. Expected, and temporary.`
        })
      }
    }
  }

  // 3. Today's weigh-in is well above the average
  const avgNow = rollingWeight(m.w, [today])[0]
  const swing = typicalSwing(m.w, all)
  if (m.w[today] != null && avgNow != null) {
    const above = m.w[today] - avgNow
    const limit = Math.max(0.5, swing != null ? swing * 2.5 : 0.5)
    if (above >= limit) {
      cards.push({
        id: 'spike',
        emoji: '〰️',
        title: `Today reads ${fmt1(above)} kg above your average`,
        body: `${
          swing != null ? `Your normal day-to-day swing is ±${fmt1(swing)} kg. ` : ''
        }One morning doesn't change the trend. Your 7-day average is ${fmt1(avgNow)} kg.`
      })
    }
  }

  return cards[0] ?? null
}

// ---------- Sunday note (Recap) ----------
// A short, factual note about the week, and one "if you want" line.
export function sundayNote(data, start) {
  const m = dayMaps(data)
  const P = makePlan(data.settings.plan)
  const today = todayKey()
  const cap = data.settings.calorie_cap
  const end = addDays(start, 6) <= today ? addDays(start, 6) : today
  const capOf = (d) => capFor(d, data.settings, data.foodLogs)
  const thisW = weekFacts(m, start, end, capOf)
  const lastW = weekFacts(m, addDays(start, -7), addDays(start, -1), capOf)

  const [avgEnd, avgStart] = rollingWeight(m.w, [end, addDays(start, -1)])
  const change = avgEnd != null && avgStart != null ? avgEnd - avgStart : null
  const planEnd = P.hidden ? null : P.plannedWeight(end)
  const gap = avgEnd != null && planEnd != null ? avgEnd - planEnd : null

  // --- Where you are
  const where = []
  if (avgEnd != null) {
    where.push(`Your 7-day average ended the week at ${fmt1(avgEnd)} kg`)
    if (change != null) where.push(Math.abs(change) < 0.05 ? 'about the same as last week' : `${sgn(change)} kg on last week`)
    if (gap != null) {
      const l = planGapLabel(gap, periodAllowance(m.meta, end))
      where.push(l.text === 'on plan' ? 'on track with the plan' : l.text.startsWith('on plan') ? 'on plan once you allow for your period' : l.text.replace(' behind', ' behind plan').replace(' ahead', ' ahead of plan'))
    }
  }
  const headline = where.length
    ? where.join(', ') + '.'
    : P.hidden
      ? 'Not enough weigh-ins this week yet.'
      : 'Not enough weigh-ins this week to place you against the plan.'

  // --- What was different from last week
  const diffs = []
  if (thisW.avgKcal != null && lastW.avgKcal != null && Math.abs(thisW.avgKcal - lastW.avgKcal) >= 60)
    diffs.push(`you ate about ${nInd(Math.abs(thisW.avgKcal - lastW.avgKcal))} kcal ${thisW.avgKcal > lastW.avgKcal ? 'more' : 'less'} a day`)
  if (thisW.gymDays !== lastW.gymDays && (thisW.days === 7 || thisW.gymDays > lastW.gymDays))
    diffs.push(`${Math.abs(thisW.gymDays - lastW.gymDays)} ${thisW.gymDays > lastW.gymDays ? 'more' : 'fewer'} gym ${Math.abs(thisW.gymDays - lastW.gymDays) === 1 ? 'day' : 'days'}`)
  if (thisW.drinkDays !== lastW.drinkDays)
    diffs.push(
      thisW.drinkDays === 0 ? 'no drinking days' : `${plural(thisW.drinkDays, 'drinking day')} (${lastW.drinkDays} last week)`
    )
  if (thisW.avgSteps != null && lastW.avgSteps != null && Math.abs(thisW.avgSteps - lastW.avgSteps) >= 800)
    diffs.push(`about ${nInd(Math.abs(thisW.avgSteps - lastW.avgSteps))} ${thisW.avgSteps > lastW.avgSteps ? 'more' : 'fewer'} steps a day`)
  if (thisW.overCap > 0) diffs.push(`${plural(thisW.overCap, 'day')} over your cap`)

  const different = diffs.length
    ? `Compared with last week: ${diffs.join('; ')}.`
    : lastW.loggedDays
      ? 'Much the same shape as last week.'
      : null

  // --- One "if you want" line, from the gap
  let suggestion = null
  const periodRoom = periodAllowance(m.meta, end)
  if (gap != null && periodRoom.active && gap > ON_TRACK_KG && gap <= ON_TRACK_KG + periodRoom.avg) {
    suggestion = 'Your period week holds water, so the scale reads high for a few days. Nothing to change.'
  } else if (gap != null && gap > ON_TRACK_KG) {
    const kcalPerDay = (gap * KCAL_PER_KG) / 21 // close it over three weeks
    if (kcalPerDay > 250) {
      // Too big to close quickly without going hungry: say so, and point at the check-in instead
      suggestion = `That ${fmt1(gap)} kg gap is too wide to close in a few weeks without going hungry, so don't try. The honest move is a plan check-in: redraw the line from your real pace (Trends → Deeper look). A line you can actually follow beats one you're always behind.`
    } else {
      const stepsRounded = Math.round(kcalPerDay / KCAL_PER_STEP / 500) * 500
      suggestion = `If you want to close that ${fmt1(gap)} kg in three weeks, it takes about ${nInd(kcalPerDay)} kcal a day: roughly ${nInd(
        stepsRounded
      )} extra steps, or ${nInd(kcalPerDay)} kcal less. Or leave it; the plan line isn't a deadline.`
    }
  } else if (gap != null && gap < -ON_TRACK_KG) {
    suggestion = `You're ahead of the line. Nothing to change; if anything, eat enough to hold your energy.`
  } else if (gap != null) {
    suggestion = 'Nothing to adjust. Same again next week is enough.'
  }

  return { headline, different, suggestion, thisW, lastW, gap, change }
}

// ---------- What-if (Deeper look) ----------
// How your pace and goal date move if you change steps and calories.
// baseRate = your real pace when known, else the plan's pace. Returns pace + goal date for the change.
export function whatIf({ baseRate, avgNow, today, goalWeight, stepsDelta = 0, kcalDelta = 0 }) {
  const extraDeficit = stepsDelta * KCAL_PER_STEP - kcalDelta
  const rate = baseRate + deficitToRate(extraDeficit)
  return {
    extraDeficit,
    rate,
    goalDate: projectedGoalDate(avgNow, rate, today, goalWeight)
  }
}

// ---------- Plan check-in ----------
// What a redraw would look like, before you confirm it.
export function checkinPreview(data, today = todayKey()) {
  const m = dayMaps(data)
  const P = makePlan(data.settings.plan)
  const all = daysSinceFirst(m.w, today)
  const avgNow = rollingWeight(m.w, [today])[0]
  const rate = paceSincePlan(m.w, data.settings.plan, today).rate
  const planToday = P.plannedWeight(today)
  return {
    plan: P,
    avgNow,
    rate,
    gap: avgNow != null && planToday != null ? avgNow - planToday : null,
    atPaceDate: projectedGoalDate(avgNow, rate, today, P.goalWeight),
    planDate: P.goalDate,
    canRedraw: avgNow != null && rate != null && rate < -0.05,
    sinceLabel: shortLabel(P.spec.revised_at ?? P.spec.start_date),
    weeksIn: Math.floor((parseKey(today) - parseKey(P.spec.revised_at ?? P.spec.start_date)) / (7 * 864e5))
  }
}

// ---------- Your real burn ----------
// What your body actually uses a day, worked out from your own logs:
//   burn ≈ average eaten + (kg lost × 7,700) ÷ days
// Uses the last 4 weeks (ending yesterday, since today isn't finished), but only the stretch
// where food was logged most days, so missing days don't skew it.
export function realBurn(data, today = todayKey()) {
  const m = dayMaps(data)
  const end = addDays(today, -1)
  const windowStart = addDays(end, -27)
  const fed = range(windowStart, end).filter((d) => m.cal[d] != null)
  if (fed.length < 14) return { ready: false, loggedDays: fed.length, needDays: 14 }

  const start = fed[0]
  const days = range(start, end)
  if (days.length < 14 || fed.length / days.length < 0.7)
    return { ready: false, loggedDays: fed.length, needDays: 14 }

  const [avgStart, avgEnd] = rollingWeight(m.w, [start, end])
  if (avgStart == null || avgEnd == null) return { ready: false, loggedDays: fed.length, needDays: 14, noWeight: true }

  const intake = fed.reduce((s, d) => s + m.cal[d], 0) / fed.length
  const kgChange = avgEnd - avgStart
  const burn = intake + (-kgChange * KCAL_PER_KG) / days.length
  const cap = data.settings.calorie_cap
  return {
    ready: true,
    burn: Math.round(burn / 10) * 10,
    intake: Math.round(intake),
    kgChange,
    days: days.length,
    loggedDays: fed.length,
    start,
    end,
    // what eating exactly your cap would do, at this burn
    capRate: -((burn - cap) * 7) / KCAL_PER_KG,
    // a burn this low usually means some food or drinks didn't get logged
    looksLow: burn < 1300
  }
}

// ---------- Period-aware plan ----------
// On a period-tagged day and the 3 days after it, water can add up to ~1 kg on the scale.
// band  = extra room on the plan band for daily weigh-ins
// avg   = extra room for the 7-day average (smoothed, so smaller)
export const PERIOD_BAND_KG = 0.8
export const PERIOD_AVG_KG = 0.4
export function periodAllowance(metaMap, key) {
  for (let i = 0; i <= 3; i++) {
    if ((metaMap[addDays(key, -i)]?.tags ?? []).includes('period')) return { band: PERIOD_BAND_KG, avg: PERIOD_AVG_KG, active: true }
  }
  return { band: 0, avg: 0, active: false }
}

// One label for "vs plan", everywhere. gap = avg − plan (positive = behind).
export function planGapLabel(gap, allowance = { avg: 0, active: false }) {
  if (gap == null) return { text: '—', tone: null }
  // Within ±0.6 kg of the line counts as on track (normal water swings)
  if (gap < -ON_TRACK_KG) return { text: `${fmt1(-gap)} kg ahead`, tone: 'good' }
  if (gap <= ON_TRACK_KG) return { text: 'on plan', tone: 'good' }
  if (allowance.active && gap <= ON_TRACK_KG + allowance.avg) return { text: 'on plan (period week)', tone: 'good' }
  return { text: `${fmt1(gap)} kg behind`, tone: 'warn', period: allowance.active }
}

// ---------- Your pace (since the plan started) ----------
// Measured only from the plan's start (or last redraw), never from before it, so old weeks
// (like imported data) can't drag it around. Needs 3 weeks; until then the plan's pace is used.
export const PACE_MIN_DAYS = 21
export function paceSincePlan(wMap, planRaw, today = todayKey()) {
  const P = makePlan(planRaw)
  const from = P.spec.revised_at ?? P.spec.start_date
  const daysIn = Math.floor((parseKey(today) - parseKey(from)) / 864e5)
  if (daysIn < PACE_MIN_DAYS) return { ready: false, daysIn, rate: null, from }
  const start = daysIn > 28 ? addDays(today, -28) : from // the last 4 weeks once you're past them
  const rate = actualRate(wMap, range(start, today))
  return { ready: rate != null, daysIn, rate, from }
}
