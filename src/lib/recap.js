import { capFor } from './mealPlan'
import { todayKey, addDays, parseKey, shortLabel } from './dates'
import {
  caloriesByDay,
  lowestWeightByDay,
  stepsByDay,
  alcoholByDay,
  gymByDay,
  weekStart,
  rollingWeight,
  alcoholStreak
} from './stats'

// Which week the recap is about: on Sunday it's this week (Mon–today);
// any other day it's last week (the most recent full week).
export function recapWeekStart(now = todayKey()) {
  const isSunday = parseKey(now).getDay() === 0
  const thisWeek = weekStart(now)
  return isSunday ? thisWeek : addDays(thisWeek, -7)
}

export function buildRecap(data, start = recapWeekStart()) {
  const today = todayKey()
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter((d) => d <= today)
  const { settings } = data

  const cal = caloriesByDay(data.foodLogs)
  const loggedDays = days.filter((d) => cal[d] != null)
  const within = loggedDays.filter((d) => cal[d] <= capFor(d, settings, data.foodLogs)).length
  const avgKcal = loggedDays.length ? Math.round(loggedDays.reduce((s, d) => s + cal[d], 0) / loggedDays.length) : null

  const st = stepsByDay(data.steps)
  const stepTotal = days.reduce((s, d) => s + (st[d] ?? 0), 0)
  const stepGoalDays = days.filter((d) => (st[d] ?? 0) >= settings.step_goal).length
  const bestStepDay = days.reduce((best, d) => ((st[d] ?? 0) > (st[best] ?? 0) ? d : best), days[0])

  const g = gymByDay(data.gym)
  const gymSessions = days.reduce((s, d) => s + (g[d]?.sessions ?? 0), 0)
  const gymDays = days.filter((d) => g[d]).length
  const gymBurn = days.reduce((s, d) => s + (g[d]?.kcal ?? 0), 0)

  const wMap = lowestWeightByDay(data.weights)
  const smooth = rollingWeight(wMap, [addDays(start, -1), days[days.length - 1]])
  const weightChange = smooth[0] != null && smooth[1] != null ? smooth[1] - smooth[0] : null
  const weightNow = smooth[1]
  const weighIns = days.filter((d) => wMap[d] != null).length

  const aMap = alcoholByDay(data.alcohol)
  const alcFree = days.filter((d) => aMap[d] === true).length

  return {
    start,
    end: days[days.length - 1],
    label: `${shortLabel(start)} – ${shortLabel(addDays(start, 6))}`,
    dayCount: days.length,
    loggedDays: loggedDays.length,
    within,
    avgKcal,
    cap: settings.calorie_cap,
    stepTotal,
    stepGoalDays,
    bestStepDay: st[bestStepDay] ? { day: bestStepDay, steps: st[bestStepDay] } : null,
    gymSessions,
    gymDays,
    gymGoal: settings.gym_goal ?? 4,
    gymBurn,
    weightNow,
    weightChange,
    weighIns,
    alcFree,
    alcStreak: alcoholStreak(aMap)
  }
}

// Banner shows on Sunday and Monday until you've opened that week's recap
const SEEN = 'ember-recap-seen'

export function recapIsNew() {
  const day = parseKey(todayKey()).getDay()
  if (day !== 0 && day !== 1) return false
  try {
    return localStorage.getItem(SEEN) !== recapWeekStart()
  } catch {
    return false
  }
}

export function markRecapSeen() {
  try {
    localStorage.setItem(SEEN, recapWeekStart())
  } catch {
    /* ignore */
  }
}
