// ---------------------------------------------------------------
// Your meal plan. To change a meal, edit it here (kcal, protein, words).
// Ticking a meal on Today saves it as a normal food log with these numbers.
// ---------------------------------------------------------------
import { todayKey, addDays } from './dates'

export const MEAL_PLAN = {
  targets: { kcal: 1300, protein: 90 }, // max kcal on plan days, protein goal (g)
  // Each meal is a list of items. Ticking a meal logs all its items; open the meal to untick one
  // (say, no curd at dinner). "optional" items (like the oil) are off unless you tap them.
  meals: [
    {
      key: 'plan_breakfast',
      name: 'Breakfast',
      items: [
        { id: 'eggs', name: '3 boiled eggs', kcal: 210, protein: 18 },
        { id: 'bread', name: '1 slice whole wheat bread', kcal: 80, protein: 3 },
        { id: 'oil', key: 'plan_breakfast_oil', name: '+1 tsp oil', kcal: 40, protein: 0, optional: true }
      ]
    },
    {
      key: 'plan_lunch',
      name: 'Lunch',
      items: [
        { id: 'soya', name: '50 g soya chunks', kcal: 172, protein: 26 },
        { id: 'veg', name: 'Onion & tomato', kcal: 33, protein: 1 },
        { id: 'oil', name: '1 tsp oil', kcal: 40, protein: 0 }
      ]
    },
    {
      key: 'plan_snack',
      name: 'Workout snack',
      items: [
        { id: 'whey', name: '1 scoop whey in water', kcal: 120, protein: 24 },
        { id: 'banana', name: '1 small banana', kcal: 90, protein: 1 }
      ]
    },
    {
      key: 'plan_dinner',
      name: 'Dinner',
      items: [
        { id: 'eggs', name: '2 boiled eggs', kcal: 140, protein: 12 },
        { id: 'bread', name: '2 slices whole wheat bread', kcal: 160, protein: 6 },
        { id: 'curd', name: '200 g toned curd', kcal: 120, protein: 7 },
        { id: 'salad', name: 'Cucumber salad', kcal: 10, protein: 0.5 }
      ]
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

// The food_key an item is saved under, e.g. 'plan_dinner:curd'
export const itemKey = (meal, item) => item.key ?? `${meal.key}:${item.id}`
export const mainItems = (meal) => meal.items.filter((i) => !i.optional)
export const mealKcal = (meal) => mainItems(meal).reduce((n, i) => n + i.kcal, 0)
export const mealProtein = (meal) => mainItems(meal).reduce((n, i) => n + i.protein, 0)
