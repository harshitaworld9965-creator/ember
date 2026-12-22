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
  history: [] // earlier versions, newest last: { start_date, start_weight, baseline_deficit, revised_at }
}

const TAPER_PER_KG = 12 // kcal/day less burn for every kg lost (BMR + steps)
const KCAL_PER_KG = 7700
const BAND = 0.18 // the faint band is ±18% of the deficit (585–840 around 712)

export { KCAL_PER_KG }

// Day-by-day projected weight for a given starting deficit, with the metabolic taper:
//   netDeficit = baseline − 12 × kgLostSoFar
//   dailyLoss  = netDeficit / 7700
//   weight     = max(goal, weight − dailyLoss)
function project(spec, baseline, days = 500) {
  const out = {}
  let w = spec.start_weight
  let key = spec.start_date
  for (let i = 0; i < days; i++) {
    out[key] = w
    const lost = spec.start_weight - w
    const deficit = baseline - TAPER_PER_KG * lost
    const loss = Math.max(0, deficit / KCAL_PER_KG)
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
  if (!Array.isArray(p.history)) p.history = []
  return p
}

const cache = new Map()

// Build the plan's lookups once per distinct spec and reuse them.
export function makePlan(raw) {
  const spec = normalizePlan(raw)
  const id = JSON.stringify([spec.start_date, spec.start_weight, spec.goal_weight, spec.baseline_deficit])
  if (cache.has(id)) return cache.get(id)

  const mid = project(spec, spec.baseline_deficit)
  const slow = project(spec, spec.baseline_deficit * (1 - BAND))
  const fast = project(spec, spec.baseline_deficit * (1 + BAND))

  const plan = {
    spec,
    goalWeight: spec.goal_weight,
    // Planned weight on a day (null before the plan starts)
    plannedWeight: (key) => mid[key] ?? null,
    // The faint band: slower plan (higher weight) to faster plan (lower weight)
    planBand: (key) => (slow[key] == null ? null : { hi: slow[key], lo: fast[key] }),
    // Starting pace in kg/week (≈ −0.65 for the original plan)
    weeklyRate: -(spec.baseline_deficit / KCAL_PER_KG) * 7,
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
    revised_at: today,
    history: [
      ...spec.history,
      {
        start_date: spec.start_date,
        start_weight: spec.start_weight,
        baseline_deficit: spec.baseline_deficit,
        revised_at: spec.revised_at
      }
    ].slice(-12)
  }
}

// Plan check-ins come round every 4 weeks from the start (or the last redraw)
export const CHECKIN_DAYS = 28
export function nextCheckin(raw) {
  const spec = normalizePlan(raw)
  return addDays(spec.revised_at ?? spec.start_date, CHECKIN_DAYS)
}
