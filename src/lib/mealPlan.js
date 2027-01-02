// ---------------------------------------------------------------
// Your meal plan. To change a meal, edit it here (kcal, protein, words).
// Ticking a meal on Today saves it as a normal food log with these numbers.
// ---------------------------------------------------------------
import { todayKey, addDays } from './dates'

export const MEAL_PLAN = {
  targets: { kcal: 1300, protein: 90 }, // max kcal on plan days, protein goal (g)
  meals: [
    {
      key: 'plan_breakfast',
      name: 'Breakfast',
      items: '3 boiled eggs + 1 slice whole wheat bread',
      kcal: 290,
      protein: 21,
      addon: { key: 'plan_breakfast_oil', name: 'Breakfast oil', label: '+1 tsp oil', kcal: 40, protein: 0 }
    },
    {
      key: 'plan_lunch',
      name: 'Lunch',
      items: '50 g soya chunks + onion & tomato + 1 tsp oil',
      kcal: 245,
      protein: 27
    },
    {
      key: 'plan_snack',
      name: 'Workout snack',
      items: '1 scoop whey in water + 1 small banana',
      kcal: 210,
      protein: 25
    },
    {
      key: 'plan_dinner',
      name: 'Dinner',
      items: '2 boiled eggs + 2 slices bread + 200 g toned curd + cucumber',
      kcal: 430,
      protein: 25.5
    }
  ],
  eggs: { batch: 10, everyDays: 2 }, // "Boiled 10 eggs" reminder
  shopping: [
    { key: 'eggs', label: 'Eggs tray', everyDays: 6 },
    { key: 'bread', label: 'Bread', everyDays: 5 }
  ]
}

export const isPlanKey = (key) => typeof key === 'string' && key.startsWith('plan_')

// What's saved in settings.meal_plan
export function normalizeMealPlan(raw) {
  const p = raw && typeof raw === 'object' ? raw : {}
  return {
    on: Boolean(p.on),
    on_since: p.on_since ?? null, // first day the plan counted
    skip: Array.isArray(p.skip) ? p.skip : [], // days you said "Not today"
    eggs_at: p.eggs_at ?? null, // day you last boiled eggs
    eggs_prev: p.eggs_prev ?? null,
    bought: p.bought && typeof p.bought === 'object' ? p.bought : {}, // { eggs: day, bread: day }
    bought_prev: p.bought_prev && typeof p.bought_prev === 'object' ? p.bought_prev : {}
  }
}

// A plan day: you ticked a plan meal, or the plan was on that day and you didn't say "Not today"
export function isPlanDay(date, settings, foodLogs) {
  if (foodLogs.some((f) => f.log_date === date && isPlanKey(f.food_key))) return true
  const mp = normalizeMealPlan(settings.meal_plan)
  return mp.on && (!mp.on_since || date >= mp.on_since) && !mp.skip.includes(date)
}

// Calorie cap for a day: the plan's max on plan days, your normal cap otherwise
export function capFor(date, settings, foodLogs) {
  return isPlanDay(date, settings, foodLogs) ? MEAL_PLAN.targets.kcal : settings.calorie_cap ?? 1000
}

// Protein eaten on a day (only logs that have protein, like plan meals)
export function proteinFor(date, foodLogs) {
  return foodLogs.filter((f) => f.log_date === date).reduce((n, f) => n + (Number(f.protein_g) || 0), 0)
}

// Days since a saved day (0 = today), or null
export function daysSince(day, today = todayKey()) {
  if (!day) return null
  let n = 0
  for (let d = day; d < today && n < 400; d = addDays(d, 1)) n++
  return n
}
