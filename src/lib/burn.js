// Calories burned: gym sessions (what you typed) + an estimate for steps.
// Always shown separately from food — the calorie ring only counts what you eat.

export const KCAL_PER_STEP = 0.04 // rough, at ~75 kg: 1,000 steps ≈ 40 kcal

// Step calories are OFF: on the cross trainer without exercise mode, the watch counts those
// movements as steps too, so steps + the gym kcal you type would count the same work twice.
// Set to true to add step calories back into "Burned".
export const COUNT_STEP_KCAL = false

// One day: each gym session in order, steps, and the total
export function burnForDay(gym, steps, key) {
  const sessions = gym
    .filter((g) => g.log_date === key)
    .sort((a, b) => (a.logged_at < b.logged_at ? -1 : 1))
    .map((g, i) => ({ id: g.id, n: i + 1, kcal: g.kcal_burned ?? null, at: g.logged_at }))
  const gymKcal = sessions.reduce((s, g) => s + (g.kcal ?? 0), 0)
  const stepCount = steps.find((s) => s.log_date === key)?.steps ?? 0
  const stepsKcal = COUNT_STEP_KCAL ? Math.round(stepCount * KCAL_PER_STEP) : 0
  return { sessions, gymKcal, steps: stepCount, stepsKcal, total: gymKcal + stepsKcal, countSteps: COUNT_STEP_KCAL }
}

// Many days at once (for charts): key → { s1, s2, more, steps, total, sessions }
export function burnByDay(gym, steps) {
  const map = {}
  const ensure = (k) => (map[k] ??= { s1: 0, s2: 0, more: 0, steps: 0, total: 0, sessions: 0, list: [] })
  const sorted = [...gym].sort((a, b) => (a.logged_at < b.logged_at ? -1 : 1))
  for (const g of sorted) {
    const d = ensure(g.log_date)
    d.sessions++
    d.list.push(g.kcal_burned ?? null)
    const v = g.kcal_burned ?? 0
    if (d.sessions === 1) d.s1 += v
    else if (d.sessions === 2) d.s2 += v
    else d.more += v
  }
  if (COUNT_STEP_KCAL) for (const s of steps) ensure(s.log_date).steps = Math.round((s.steps ?? 0) * KCAL_PER_STEP)
  for (const d of Object.values(map)) d.total = d.s1 + d.s2 + d.more + d.steps
  return map
}
