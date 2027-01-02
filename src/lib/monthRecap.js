import { capFor } from './mealPlan'
// Monthly recap: one quiet screen per month. Facts only, plus one Proud entry from that month.
import { todayKey, addDays, parseKey } from './dates'
import { rollingWeight } from './stats'
import { dayMaps } from './insights'

export const monthStartOf = (key) => key.slice(0, 8) + '01'
export const prevMonth = (start) => monthStartOf(addDays(start, -1))
export const nextMonth = (start) => monthStartOf(addDays(start, 32))
export const monthEndOf = (start) => addDays(nextMonth(start), -1)
export const monthName = (start, withYear = false) =>
  parseKey(start).toLocaleDateString('en-IN', withYear ? { month: 'long', year: 'numeric' } : { month: 'long' })

// The month the recap is about: last month (the current one isn't finished)
export const lastMonthStart = (today = todayKey()) => prevMonth(monthStartOf(today))

export function buildMonth(data, start, today = todayKey()) {
  const m = dayMaps(data)
  const end = monthEndOf(start) < today ? monthEndOf(start) : today
  const days = []
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d)

  const fed = days.filter((d) => m.cal[d] != null)
  const avgKcal = fed.length ? Math.round(fed.reduce((s, d) => s + m.cal[d], 0) / fed.length) : null
  const withinCap = fed.filter((d) => m.cal[d] <= capFor(d, data.settings, data.foodLogs)).length

  const stepDays = days.filter((d) => m.st[d] > 0)
  const avgSteps = stepDays.length ? Math.round(stepDays.reduce((s, d) => s + m.st[d], 0) / stepDays.length) : null

  const checkins = days.filter((d) => m.a[d] != null)
  const free = checkins.filter((d) => m.a[d] === true).length

  const weighIns = days.map((d) => m.w[d]).filter((v) => v != null)
  const [avgEnd, avgBefore] = rollingWeight(m.w, [end, addDays(start, -1)])
  // if there was nothing before the month, compare with the first week's average
  const firstAvg = avgBefore ?? rollingWeight(m.w, [addDays(start, 6)])[0]
  const change = avgEnd != null && firstAvg != null ? avgEnd - firstAvg : null

  const proudInMonth = (data.proud ?? []).filter((p) => p.log_date >= start && p.log_date <= end)
  const kept = proudInMonth.filter((p) => p.kept)
  const pool = kept.length ? kept : proudInMonth
  const proud = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null

  return {
    start,
    end,
    days: days.length,
    loggedFoodDays: fed.length,
    avgKcal,
    withinCap,
    gymDays: days.filter((d) => m.g[d]).length,
    avgSteps,
    checkins: checkins.length,
    free,
    weighIns: weighIns.length,
    low: weighIns.length ? Math.min(...weighIns) : null,
    avgEnd,
    change,
    proud,
    empty: !fed.length && !weighIns.length && !stepDays.length && !checkins.length
  }
}

// Banner on Today for the first 5 days of a month, until opened
const SEEN = 'ember-month-recap-seen'
export function monthRecapIsNew(today = todayKey()) {
  if (Number(today.slice(8)) > 5) return false
  try {
    return localStorage.getItem(SEEN) !== lastMonthStart(today)
  } catch {
    return false
  }
}
export function markMonthRecapSeen(start) {
  try {
    localStorage.setItem(SEEN, start)
  } catch {
    /* ignore */
  }
}
