import { todayKey, addDays, parseKey } from './dates'

// { 'YYYY-MM-DD': total kcal }
export function caloriesByDay(foodLogs) {
  const map = {}
  for (const f of foodLogs) map[f.log_date] = (map[f.log_date] ?? 0) + f.kcal
  return map
}

// { 'YYYY-MM-DD': kg } — one weight per day: the LATEST entry you saved that day
export function weightByDay(weights) {
  const map = {}
  const latestAt = {}
  for (const w of weights) {
    if (latestAt[w.log_date] === undefined || w.logged_at > latestAt[w.log_date]) {
      latestAt[w.log_date] = w.logged_at
      map[w.log_date] = Number(w.kg)
    }
  }
  return map
}

// Old name kept so other files don't need changing (it now returns the latest, not the lowest)
export const lowestWeightByDay = weightByDay

export function stepsByDay(steps) {
  const map = {}
  for (const s of steps) map[s.log_date] = s.steps
  return map
}

export function alcoholByDay(rows) {
  const map = {}
  for (const r of rows) map[r.log_date] = r.alcohol_free
  return map
}

// A day "counts" as logged if you logged ANYTHING that day:
// food, steps (more than 0), a weigh-in, a workout, the alcohol check-in,
// water, meds, a tag — or you marked it as a rough day.
export function loggedDaySet({ foodLogs = [], weights = [], steps = [], alcohol = [], gym = [], dayMeta = [] }) {
  const days = new Set()
  for (const f of foodLogs) days.add(f.log_date)
  for (const w of weights) days.add(w.log_date)
  for (const s of steps) if (s.steps > 0) days.add(s.log_date)
  for (const a of alcohol) days.add(a.log_date)
  for (const g of gym) days.add(g.log_date)
  for (const m of dayMeta) {
    if (m.rough || m.water_ml > 0 || m.meds_taken || (m.tags && m.tags.length)) days.add(m.log_date)
  }
  return days
}

// { 'YYYY-MM-DD': { rough, water_ml, meds_taken, tags } }
export function dayMetaByDay(dayMeta) {
  const map = {}
  for (const m of dayMeta) map[m.log_date] = m
  return map
}

// Calories eaten in the Mon–Sun week containing `key`, plus how many days of that week are left
export function weekCalories(foodLogs, key = todayKey()) {
  const start = weekStart(key)
  const end = addDays(start, 6)
  let total = 0
  for (const f of foodLogs) if (f.log_date >= start && f.log_date <= end) total += f.kcal
  const today = todayKey()
  let daysLeft = 0
  for (let i = 0; i < 7; i++) if (addDays(start, i) > today) daysLeft++
  return { start, end, total, daysLeft }
}

// Logging streak with the "never miss twice" rule:
// one missed day is forgiven, two missed days in a row end the streak.
// Today not logged yet doesn't break anything.
export function loggingStreak(data) {
  return loggingStreakInfo(data).streak
}

// Same as above, plus the first day of the streak (used to celebrate each streak once)
export function loggingStreakInfo(data) {
  const days = loggedDaySet(data)
  let key = todayKey()
  if (!days.has(key)) key = addDays(key, -1)
  let streak = 0
  let misses = 0
  let start = null
  for (let i = 0; i < 3650; i++) {
    if (days.has(key)) {
      streak++
      misses = 0
      start = key
    } else {
      misses++
      if (misses >= 2) break
    }
    key = addDays(key, -1)
  }
  return { streak, start }
}

// Current alcohol-free streak: consecutive alcohol-free days ending today
// (or yesterday, if today isn't checked in yet). A slip or an unchecked day ends it.
export function alcoholStreak(alcoholMap) {
  let key = todayKey()
  if (alcoholMap[key] === undefined) key = addDays(key, -1)
  let n = 0
  while (alcoholMap[key] === true) {
    n++
    key = addDays(key, -1)
  }
  return n
}

// First day of the current alcohol-free streak (null if no streak)
export function alcoholStreakStart(alcoholMap) {
  let key = todayKey()
  if (alcoholMap[key] === undefined) key = addDays(key, -1)
  let start = null
  while (alcoholMap[key] === true) {
    start = key
    key = addDays(key, -1)
  }
  return start
}

export function bestAlcoholStreak(alcoholMap) {
  const keys = Object.keys(alcoholMap).sort()
  let best = 0
  let run = 0
  let prev = null
  for (const k of keys) {
    if (alcoholMap[k] === true && prev && addDays(prev, 1) === k && alcoholMap[prev] === true) run++
    else run = alcoholMap[k] === true ? 1 : 0
    best = Math.max(best, run)
    prev = k
  }
  return best
}

export function totalAlcoholFreeDays(alcoholMap) {
  return Object.values(alcoholMap).filter((v) => v === true).length
}

export function average(nums) {
  if (!nums.length) return null
  return nums.reduce((a, b) => a + b, 0) / nums.length
}

// { 'YYYY-MM-DD': { sessions, kcal } } — kcal is the sum of sessions that have a number
export function gymByDay(gym) {
  const map = {}
  for (const g of gym) {
    const d = (map[g.log_date] ??= { sessions: 0, kcal: 0 })
    d.sessions++
    if (g.kcal_burned != null) d.kcal += g.kcal_burned
  }
  return map
}

// Monday of the week that contains `key`
export function weekStart(key = todayKey()) {
  const dow = (parseKey(key).getDay() + 6) % 7
  return addDays(key, -dow)
}

// Number of days in the week (Mon–Sun) containing `key` with at least one gym session
export function gymDaysInWeek(gymMap, key = todayKey()) {
  const start = weekStart(key)
  let n = 0
  for (let i = 0; i < 7; i++) if (gymMap[addDays(start, i)]) n++
  return n
}

export function gymDaysThisWeek(gymMap) {
  return gymDaysInWeek(gymMap, todayKey())
}

// 7-day rolling average of daily-lowest weight, for each day in `days`.
// Uses whatever weigh-ins exist in the 7 days ending on that day (null if none).
export function rollingWeight(weightMap, days, window = 7) {
  return days.map((d) => {
    const vals = []
    for (let i = 0; i < window; i++) {
      const v = weightMap[addDays(d, -i)]
      if (v != null) vals.push(v)
    }
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null
  })
}

// kg per week, from the first to the last smoothed value in the range
export function weeklyTrend(smoothed, days) {
  const pts = smoothed.map((v, i) => ({ v, i })).filter((p) => p.v != null)
  if (pts.length < 2) return null
  const first = pts[0]
  const last = pts[pts.length - 1]
  const spanDays = last.i - first.i
  if (spanDays < 3) return null
  return ((last.v - first.v) / spanDays) * 7
}
