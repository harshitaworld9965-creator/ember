import { addDays } from './dates'

// ---------- Hardcoded 1,000 kcal/day plan (from your projection spec) ----------
// Change these if the plan changes. The plan line on Trends is drawn from them.
export const PLAN = {
     START_DATE: '2026-12-11',
  START_WEIGHT: 76.5, // kg — your 7-day average on the start date (compare like with like)
  GOAL_WEIGHT: 68.0, // kg
  BASELINE_DEFICIT: 712, // kcal/day at the start (range 585–840)
  DEFICIT_SLOW: 585, // slower edge of the faint band
  DEFICIT_FAST: 840, // faster edge of the faint band
  TAPER_PER_KG: 12, // kcal/day less burn for every kg lost (BMR + steps)
  KCAL_PER_KG: 7700
}

// Day-by-day projected weight for a given starting deficit, with the metabolic taper:
//   netDeficit = baseline − 12 × kgLostSoFar
//   dailyLoss  = netDeficit / 7700
//   weight     = max(goal, weight − dailyLoss)
// Returned as { 'YYYY-MM-DD': kg }, from START_DATE for `days` days.
function project(baseline, days = 400) {
  const out = {}
  let w = PLAN.START_WEIGHT
  let key = PLAN.START_DATE
  for (let i = 0; i < days; i++) {
    out[key] = w
    const lost = PLAN.START_WEIGHT - w
    const deficit = baseline - PLAN.TAPER_PER_KG * lost
    const loss = Math.max(0, deficit / PLAN.KCAL_PER_KG)
    w = Math.max(PLAN.GOAL_WEIGHT, w - loss)
    key = addDays(key, 1)
  }
  return out
}

// Worked out once, then just looked up
const MID = project(PLAN.BASELINE_DEFICIT)
const SLOW = project(PLAN.DEFICIT_SLOW)
const FAST = project(PLAN.DEFICIT_FAST)

// Planned weight on a day (null before the plan starts)
export const plannedWeight = (key) => MID[key] ?? null

// The faint band: slower plan (higher weight) to faster plan (lower weight)
export const planBand = (key) => (SLOW[key] == null ? null : { hi: SLOW[key], lo: FAST[key] })

// Starting pace in kg/week, for the "Plan target" pill (≈ −0.65)
export const planWeeklyRate = -(PLAN.BASELINE_DEFICIT / PLAN.KCAL_PER_KG) * 7

// First day the plan reaches the goal weight
export function planGoalDate() {
  return Object.keys(MID).find((k) => MID[k] <= PLAN.GOAL_WEIGHT) ?? null
}