import { addDays } from './dates'

// ---------- Your weight plan ----------
// The plan used to be fixed numbers here. It now lives in Settings (dl_settings.plan),
// so a plan check-in can redraw it from your real pace. These are the original values,
// used until you redraw.
export const DEFAULT_PLAN = {
  start_date: '2026-12-11',
  start_weight: 76.5, // kg — 7-day average on the start date (compare like with like)
  goal_weight: 68.0, // kg
  baseline_deficit: 712, // kcal/day at the start (band 585–840)
  revised_at: null, // set when the plan is redrawn
  weekly_rate: null, // kg/week you chose yourself (e.g. -0.4). When set, the line is straight at that pace
  hidden: false, // hide the plan line and "vs plan" everywhere
  history: [] // earlier versions, newest last: { start_date, start_weight, baseline_deficit, revised_at }
}

const TAPER_PER_KG = 12 // kcal/day less burn for every kg lost (BMR + steps)
const KCAL_PER_KG = 7700
// The "on track" band: ±0.6 kg around the plan line, so normal water swings don't read as behind
export const ON_TRACK_KG = 0.6

export { KCAL_PER_KG }

// Day-by-day projected weight for a given starting deficit, with the metabolic taper:
//   netDeficit = baseline − 12 × kgLostSoFar
//   dailyLoss  = netDeficit / 7700
//   weight     = max(goal, weight − dailyLoss)
// With your own weekly pace the line is straight: the same kg every week until the goal.
function project(spec, baseline, days = 900) {
  const out = {}
  let w = spec.start_weight
  let key = spec.start_date
  const fixed = spec.weekly_rate != null ? Math.max(0, -spec.weekly_rate / 7) : null
  for (let i = 0; i < days; i++) {
    out[key] = w
    const lost = spec.start_weight - w
    const deficit = baseline - TAPER_PER_KG * lost
    const loss = fixed ?? Math.max(0, deficit / KCAL_PER_KG)
    w = Math.max(spec.goal_weight, w - loss)
    key = addDays(key, 1)
  }
  return out
}

// Fills in anything missing from a stored plan (older rows, partial edits)
export function normalizePlan(raw) {
  const p = { ...DEFAULT_PLAN, ...(raw || {}) }
  p.start_weight = Number(p.start_weight)
  p.goal_weight = Number(p.goal_weight)
  p.baseline_deficit = Number(p.baseline_deficit)
  p.weekly_rate = p.weekly_rate == null || p.weekly_rate === '' ? null : Number(p.weekly_rate)
  if (p.weekly_rate != null && !(p.weekly_rate < 0)) p.weekly_rate = null
  p.hidden = Boolean(p.hidden)
  if (!Array.isArray(p.history)) p.history = []
  return p
}

const cache = new Map()

// Build the plan's lookups once per distinct spec and reuse them.
export function makePlan(raw) {
  const spec = normalizePlan(raw)
  const id = JSON.stringify([spec.start_date, spec.start_weight, spec.goal_weight, spec.baseline_deficit, spec.weekly_rate, spec.hidden])
  if (cache.has(id)) return cache.get(id)

  const mid = project(spec, spec.baseline_deficit)

  const plan = {
    spec,
    hidden: spec.hidden,
    custom: spec.weekly_rate != null,
    goalWeight: spec.goal_weight,
    // Planned weight on a day (null before the plan starts)
    plannedWeight: (key) => mid[key] ?? null,
    // The "on track" band: ±0.6 kg around the line
    planBand: (key) => (mid[key] == null ? null : { hi: mid[key] + ON_TRACK_KG, lo: mid[key] - ON_TRACK_KG }),
    // Starting pace in kg/week (≈ −0.65 for the original plan)
    weeklyRate: spec.weekly_rate ?? -(spec.baseline_deficit / KCAL_PER_KG) * 7,
    // First day the plan reaches the goal weight
    goalDate: Object.keys(mid).find((k) => mid[k] <= spec.goal_weight) ?? null
  }
  cache.set(id, plan)
  return plan
}

// kg/week ⇄ kcal/day
export const rateToDeficit = (kgPerWeek) => (-kgPerWeek * KCAL_PER_KG) / 7
export const deficitToRate = (kcalPerDay) => -(kcalPerDay / KCAL_PER_KG) * 7

// A redrawn plan: starts today from your current 7-day average, at your real pace.
// The deficit is kept between 300 and 1,000 kcal/day so the line stays sensible.
export function redrawPlan(current, { today, startWeight, ratePerWeek }) {
  const spec = normalizePlan(current)
  const deficit = Math.round(Math.min(1000, Math.max(300, rateToDeficit(ratePerWeek))))
  return {
    ...spec,
    start_date: today,
    start_weight: Number(startWeight.toFixed(1)),
    baseline_deficit: deficit,
    weekly_rate: null,
    revised_at: today,
    history: [...spec.history, snapshot(spec)].slice(-12)
  }
}

// Snapshot of the current line, kept in history when the plan changes
const snapshot = (spec) => ({
  start_date: spec.start_date,
  start_weight: spec.start_weight,
  baseline_deficit: spec.baseline_deficit,
  weekly_rate: spec.weekly_rate,
  goal_weight: spec.goal_weight,
  revised_at: spec.revised_at
})

// Your own plan: a weekly pace and goal you choose. Keeps the same start unless restart is true,
// in which case the line starts today from your 7-day average. Weigh-ins are never touched.
export function customPlan(current, { weeklyRate, goalWeight, restart = false, today, startWeight }) {
  const spec = normalizePlan(current)
  const rate = Math.min(-0.05, Math.max(-1.5, Number(weeklyRate)))
  const next = {
    ...spec,
    weekly_rate: Number(rate.toFixed(2)),
    baseline_deficit: Math.round(rateToDeficit(rate)),
    goal_weight: Number(Number(goalWeight).toFixed(1)),
    history: [...spec.history, snapshot(spec)].slice(-12)
  }
  if (restart && startWeight != null) {
    next.start_date = today
    next.start_weight = Number(startWeight.toFixed(1))
    next.revised_at = today
  }
  return next
}

// Plan check-ins come round every 4 weeks from the start (or the last redraw)
export const CHECKIN_DAYS = 28
export function nextCheckin(raw) {
  const spec = normalizePlan(raw)
  return addDays(spec.revised_at ?? spec.start_date, CHECKIN_DAYS)
}
