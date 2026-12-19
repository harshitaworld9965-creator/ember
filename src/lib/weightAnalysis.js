// Weight analysis — plain maths used by the weight detail screen and the Trends readout.
// Everything works on a "weight map": { 'YYYY-MM-DD': kg } (one weight per day, latest wins).
import { addDays, parseKey } from './dates'
import { PLAN } from './plan'

const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null)
const median = (arr) => {
  if (!arr.length) return null
  const s = [...arr].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

// The weigh-in "before" a day's event: that morning, else the day before.
const before = (wMap, d) => wMap[d] ?? wMap[addDays(d, -1)] ?? null
// The weigh-in "after": next morning, else the morning after that.
const after = (wMap, d) => wMap[addDays(d, 1)] ?? wMap[addDays(d, 2)] ?? null

// How weight changed after one day (null if there's no weigh-in around it)
export function nextDayChange(wMap, d) {
  const b = before(wMap, d)
  const a = after(wMap, d)
  return b == null || a == null ? null : a - b
}

// Days until weight was back at (or below) where it started. null = not back within 5 days / no data.
function daysToSettle(wMap, d) {
  const b = before(wMap, d)
  if (b == null) return null
  for (let i = 1; i <= 5; i++) {
    const v = wMap[addDays(d, i)]
    if (v != null && v <= b + 0.05) return i
  }
  return null
}

// Average next-day change after days that match `isEvent`, compared with all other days.
// days = the date keys to look at (oldest → newest).
export function effectOf(wMap, days, isEvent) {
  const hit = []
  const other = []
  const settle = []
  for (const d of days) {
    const c = nextDayChange(wMap, d)
    if (c == null) continue
    if (isEvent(d)) {
      hit.push(c)
      const s = daysToSettle(wMap, d)
      if (s != null) settle.push(s)
    } else other.push(c)
  }
  return {
    n: hit.length,
    avg: mean(hit),
    normal: mean(other),
    settleDays: settle.length ? Math.round(mean(settle)) : null,
    settledCount: settle.length
  }
}

// Typical day-to-day swing (median of absolute changes between consecutive weigh-ins ≤ 2 days apart)
export function typicalSwing(wMap, days) {
  const diffs = []
  let prev = null
  for (const d of days) {
    const v = wMap[d]
    if (v == null) continue
    if (prev && (parseKey(d) - parseKey(prev.d)) / 864e5 <= 2) diffs.push(Math.abs(v - prev.v))
    prev = { d, v }
  }
  return diffs.length >= 3 ? median(diffs) : null
}

// Actual rate in kg/week: a straight line fitted through the weigh-ins in `days`
// (less jumpy than first-vs-last). Needs at least 5 weigh-ins over 7+ days.
export function actualRate(wMap, days) {
  const pts = days.map((d, i) => ({ x: i, y: wMap[d] })).filter((p) => p.y != null)
  if (pts.length < 5 || pts[pts.length - 1].x - pts[0].x < 7) return null
  const mx = mean(pts.map((p) => p.x))
  const my = mean(pts.map((p) => p.y))
  let num = 0
  let den = 0
  for (const p of pts) {
    num += (p.x - mx) * (p.y - my)
    den += (p.x - mx) ** 2
  }
  return den ? (num / den) * 7 : null
}

// When you'd reach the goal at a given kg/week rate (null if not losing)
export function projectedGoalDate(fromKg, ratePerWeek, fromKey) {
  if (fromKg == null || ratePerWeek == null || ratePerWeek >= -0.02) return null
  if (fromKg <= PLAN.GOAL_WEIGHT) return fromKey
  const daysNeeded = Math.ceil((fromKg - PLAN.GOAL_WEIGHT) / (-ratePerWeek / 7))
  if (daysNeeded > 730) return null
  return addDays(fromKey, daysNeeded)
}

// Week-by-week averages (weeks start Monday), newest first. Only weeks with a weigh-in.
export function weeklyAverages(wMap, days) {
  const weeks = new Map()
  for (const d of days) {
    const v = wMap[d]
    if (v == null) continue
    const dt = parseKey(d)
    const monday = addDays(d, -((dt.getDay() + 6) % 7))
    if (!weeks.has(monday)) weeks.set(monday, [])
    weeks.get(monday).push(v)
  }
  const list = [...weeks.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([start, vals]) => ({ start, avg: mean(vals), count: vals.length }))
  return list
    .map((w, i) => ({ ...w, change: i ? w.avg - list[i - 1].avg : null }))
    .reverse()
}

// Which weekday you tend to weigh heaviest / lightest, compared with the days around it.
// Needs about 3 weeks of weigh-ins, otherwise returns null.
export function weekdayPattern(wMap, days) {
  const byDay = Array.from({ length: 7 }, () => [])
  for (const d of days) {
    const v = wMap[d]
    if (v == null) continue
    const around = []
    for (let i = -3; i <= 3; i++) {
      const u = wMap[addDays(d, i)]
      if (u != null) around.push(u)
    }
    if (around.length < 4) continue
    byDay[parseKey(d).getDay()].push(v - mean(around))
  }
  const avgs = byDay.map((arr, i) => ({ day: i, avg: arr.length >= 2 ? mean(arr) : null, n: arr.length }))
  const ok = avgs.filter((a) => a.avg != null)
  if (ok.length < 5) return null
  const heavy = ok.reduce((a, b) => (b.avg > a.avg ? b : a))
  const light = ok.reduce((a, b) => (b.avg < a.avg ? b : a))
  return { days: avgs, heavy, light }
}

// All date keys from the first weigh-in to today
export function daysSinceFirst(weightMap, todayKey) {
  const keys = Object.keys(weightMap).sort()
  if (!keys.length) return [todayKey]
  const out = []
  for (let d = keys[0]; d <= todayKey; d = addDays(d, 1)) out.push(d)
  return out
}

