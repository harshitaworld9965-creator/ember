// "Share with AI": a plain-text summary of the last N days that you can paste into
// Gemini or ChatGPT (or attach as a file) and ask how you're doing.
import { addDays, todayKey, parseKey } from './dates'
import { caloriesByDay, weightByDay, stepsByDay, alcoholByDay, dayMetaByDay } from './stats'
import { burnByDay, COUNT_STEP_KCAL, KCAL_PER_STEP } from './burn'
import { makePlan } from './plan'
import { isDrink } from './drinks'
import { tagByKey } from './tags'
import { MOODS } from './care/routine'
import { MEAL_PLAN, capFor, isPlanDay, proteinFor, mainItems, mealKcal, mealProtein } from './mealPlan'
import { sleepHoursOrNull } from './care/sleep'

const fmtDate = (key, year = false) =>
  parseKey(key).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(year ? { year: 'numeric' } : {})
  })
const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null)
const r0 = (n) => (n == null ? '—' : Math.round(n).toLocaleString('en-IN'))
const r1 = (n) => (n == null ? '—' : n.toFixed(1))
const pl = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
const moodLabel = (v) => MOODS.find((m) => m.value === v)?.label ?? null

export const AI_PROMPT =
  "I'm sharing my daily log from my personal health app, Ember. Please look at it and tell me how I'm doing: " +
  'my weight trend compared with my plan, calories, steps, gym, alcohol, and any patterns you notice ' +
  '(for example what happens on days I drink, sleep badly or feel low). Be kind but honest, keep it simple, ' +
  'and suggest 2–3 small, realistic things to try next.'

export function rangeFor(days, endKey = todayKey()) {
  return { from: addDays(endKey, -(days - 1)), to: endKey, days }
}

export function buildAiReport(data, care, { days, includeCare = true, includeMeds = true }) {
  const today = todayKey()
  const { from, to } = rangeFor(days, today)
  const keys = Array.from({ length: days }, (_, i) => addDays(from, i))

  const cal = caloriesByDay(data.foodLogs)
  const w = weightByDay(data.weights)
  const st = stepsByDay(data.steps)
  const alc = alcoholByDay(data.alcohol)
  const meta = dayMetaByDay(data.dayMeta)
  const burn = burnByDay(data.gym, data.steps)
  const s = data.settings
  const cap = s.calorie_cap ?? 1000
  const stepGoal = s.step_goal
  const P = makePlan(s.plan)
  const careOn = includeCare && care && !care.missing && !care.loading

  // Foods per day: "Daal ×2, Oats, Beer"
  const foodsBy = {}
  const drinksBy = {}
  for (const f of data.foodLogs) {
    if (f.log_date < from || f.log_date > to) continue
    ;(foodsBy[f.log_date] ??= {})[f.name] = ((foodsBy[f.log_date] ?? {})[f.name] ?? 0) + 1
    if (isDrink(f)) drinksBy[f.log_date] = (drinksBy[f.log_date] ?? 0) + 1
  }
  const foodsText = (k) =>
    Object.entries(foodsBy[k] ?? {})
      .map(([n, c]) => (c > 1 ? `${n} ×${c}` : n))
      .join(', ')

  // 7-day average weight ending on a day
  const avg7 = (k) => avg(Array.from({ length: 7 }, (_, i) => w[addDays(k, -i)]).filter((v) => v != null))

  const rows = keys.map((k) => {
    const m = meta[k] ?? {}
    const b = burn[k]
    const cd = care?.days?.[k]
    return {
      k,
      kcal: cal[k] ?? null,
      cap: capFor(k, s, data.foodLogs),
      planDay: isPlanDay(k, s, data.foodLogs),
      protein: proteinFor(k, data.foodLogs),
      foods: foodsText(k),
      drinks: drinksBy[k] ?? 0,
      steps: st[k] ?? null,
      gymSessions: b?.sessions ?? 0,
      gymKcal: b ? b.s1 + b.s2 + b.more : 0,
      weight: w[k] ?? null,
      alcoholFree: alc[k] ?? null,
      water: m.water_ml ?? null,
      meds: m.meds_taken ?? null,
      rough: !!m.rough,
      tags: (m.tags ?? []).map((t) => tagByKey[t]?.label ?? t),
      mood: careOn ? moodLabel(cd?.mood) : null,
      energy: careOn ? cd?.energy ?? null : null,
      sleep: careOn ? sleepHoursOrNull(care.sleep ?? [], care.days, k) : null
    }
  })

  const logged = rows.filter((r) => r.kcal != null)
  const stepDays = rows.filter((r) => r.steps > 0)
  const weighed = rows.filter((r) => r.weight != null)
  const alcKnown = rows.filter((r) => r.alcoholFree != null)
  const lines = []

  lines.push(`# My Ember log: ${fmtDate(from, true)} to ${fmtDate(to, true)} (${days} days)`)
  lines.push('')
  lines.push(AI_PROMPT)
  lines.push('')
  lines.push(`(Today, ${fmtDate(today)}, may not be finished yet. A "—" means nothing was logged.)`)
  lines.push('')

  lines.push('## My setup')
  lines.push(`- Daily calorie cap: ${cap} kcal. Drinks I log are counted in calories eaten.`)
  if (rows.some((r) => r.planDay)) {
    lines.push(
      `- Meal plan on ${rows.filter((r) => r.planDay).length} of these days: cap ${MEAL_PLAN.targets.kcal} kcal and ${MEAL_PLAN.targets.protein}+ g protein on plan days. ` +
        `Meals: ${MEAL_PLAN.meals.map((m) => `${m.name} (${mainItems(m).map((i) => i.name).join(' + ')}, ${mealKcal(m)} kcal, ${mealProtein(m)} g protein)`).join('; ')}. Each item is logged separately, so a skipped item shows as missing from that day's foods.`
    )
  }
  if (stepGoal) lines.push(`- Step goal: ${r0(stepGoal)} a day.`)
  if (s.gym_goal) lines.push(`- Gym goal: ${s.gym_goal} days a week. Gym calories come from my watch.`)
  lines.push(
    COUNT_STEP_KCAL
      ? '- Calories burned include steps.'
      : `- Calories burned are gym only. Steps are not added (my watch can count cross-trainer steps twice). Steps burn roughly ${KCAL_PER_STEP} kcal each.`
  )
  if (!P.hidden) {
    const planToday = P.plannedWeight(today)
    lines.push(
      `- Weight plan: started ${fmtDate(P.spec.start_date, true)} at ${P.spec.start_weight} kg, goal ${P.goalWeight} kg, ` +
        `pace about ${Math.abs(P.weeklyRate).toFixed(2)} kg a week` +
        (P.goalDate ? `, reaching the goal around ${fmtDate(P.goalDate, true)}` : '') +
        (planToday != null ? `. Planned weight today: ${planToday.toFixed(1)} kg` : '') +
        '. Within ±0.6 kg of the plan counts as on track.'
    )
  }
  lines.push('')

  lines.push('## Summary')
  const kcals = logged.map((r) => r.kcal)
  lines.push(
    `- Food logged on ${logged.length} of ${days} days. Average eaten: ${r0(avg(kcals))} kcal. ` +
      `Days over the cap: ${logged.filter((r) => r.kcal > r.cap).length}.`
  )
  const protDays = rows.filter((r) => r.protein > 0)
  if (protDays.length)
    lines.push(
      `- Protein (only counted for meals that have it, like plan meals): average ${r0(avg(protDays.map((r) => r.protein)))} g on ${pl(protDays.length, 'day')}.`
    )
  lines.push(
    `- Steps: average ${r0(avg(stepDays.map((r) => r.steps)))} a day (${pl(stepDays.length, 'day')} logged)` +
      (stepGoal ? `, goal hit on ${pl(stepDays.filter((r) => r.steps >= stepGoal).length, 'day')}.` : '.')
  )
  const gymDays = rows.filter((r) => r.gymSessions > 0)
  lines.push(
    `- Gym: ${rows.reduce((a, r) => a + r.gymSessions, 0)} sessions on ${pl(gymDays.length, 'day')}. ` +
      `Average burned on gym days: ${r0(avg(gymDays.map((r) => r.gymKcal).filter((v) => v > 0)))} kcal.`
  )
  if (weighed.length) {
    const first = weighed[0]
    const last = weighed[weighed.length - 1]
    lines.push(
      `- Weight: ${weighed.length} weigh-ins. First ${first.weight.toFixed(1)} kg (${fmtDate(first.k)}), ` +
        `last ${last.weight.toFixed(1)} kg (${fmtDate(last.k)}), change ${(last.weight - first.weight >= 0 ? '+' : '')}${(last.weight - first.weight).toFixed(1)} kg. ` +
        `7-day average now: ${r1(avg7(to))} kg` +
        (!P.hidden && P.plannedWeight(to) != null ? ` (plan: ${P.plannedWeight(to).toFixed(1)} kg).` : '.')
    )
  } else lines.push('- Weight: no weigh-ins in this period.')
  lines.push(
    `- Alcohol-free on ${alcKnown.filter((r) => r.alcoholFree).length} of ${alcKnown.length} days marked. ` +
      `Drinks logged: ${rows.reduce((a, r) => a + r.drinks, 0)}.`
  )
  const waters = rows.map((r) => r.water).filter((v) => v > 0)
  if (waters.length) lines.push(`- Water: average ${r1(avg(waters) / 1000)} L on ${pl(waters.length, 'day')} logged.`)
  if (includeMeds) {
    lines.push(`- Meds taken on ${rows.filter((r) => r.meds).length} of ${days} days.`)
    const rough = rows.filter((r) => r.rough).length
    if (rough) lines.push(`- Rough days: ${rough}.`)
  }
  const tagCount = {}
  for (const r of rows) for (const t of r.tags) if (includeMeds || t !== 'Meds changed') tagCount[t] = (tagCount[t] ?? 0) + 1
  if (Object.keys(tagCount).length)
    lines.push(`- Tags: ${Object.entries(tagCount).map(([t, c]) => `${t} ${c}×`).join(', ')}.`)
  if (careOn) {
    const sl = rows.map((r) => r.sleep).filter((v) => v != null)
    const md = rows.map((r) => MOODS.find((m) => m.label === r.mood)?.value).filter(Boolean)
    if (sl.length) lines.push(`- Sleep: average ${r1(avg(sl))} h on ${pl(sl.length, 'night')} logged.`)
    if (md.length) lines.push(`- Mood: average ${r1(avg(md))} out of 5 (1 Low … 5 Great) on ${pl(md.length, 'day')}.`)
  }
  lines.push('')

  lines.push('## Day by day')
  const hasProtein = rows.some((r) => r.protein > 0)
  const cols = ['Date', 'Eaten (kcal)', ...(hasProtein ? ['Protein (g)'] : []), 'Foods', 'Steps', 'Gym', 'Weight (kg)', 'Alcohol-free', 'Water (L)']
  if (includeMeds) cols.push('Meds')
  if (careOn) cols.push('Mood', 'Energy', 'Sleep (h)')
  cols.push('Notes')
  lines.push(`| ${cols.join(' | ')} |`)
  lines.push(`| ${cols.map(() => '---').join(' | ')} |`)
  for (const r of rows) {
    const notes = [r.rough && includeMeds ? 'Rough day' : null, ...r.tags.filter((t) => includeMeds || t !== 'Meds changed')]
      .filter(Boolean)
      .join(', ')
    const cells = [
      fmtDate(r.k),
      r.kcal == null ? '—' : r0(r.kcal),
      ...(hasProtein ? [r.protein ? r0(r.protein) : '—'] : []),
      r.foods || '—',
      r.steps == null ? '—' : r0(r.steps),
      r.gymSessions ? `${r.gymSessions}×${r.gymKcal ? `, ${r0(r.gymKcal)} kcal` : ''}` : '—',
      r.weight == null ? '—' : r.weight.toFixed(1),
      r.alcoholFree == null ? '—' : r.alcoholFree ? 'Yes' : `No${r.drinks ? ` (${pl(r.drinks, 'drink')})` : ''}`,
      r.water ? (r.water / 1000).toFixed(1) : '—'
    ]
    if (includeMeds) cells.push(r.meds == null ? '—' : r.meds ? 'Yes' : 'No')
    if (careOn) cells.push(r.mood ?? '—', r.energy ?? '—', r.sleep == null ? '—' : r1(r.sleep))
    cells.push(notes || '—')
    lines.push(`| ${cells.join(' | ')} |`)
  }
  lines.push('')
  return { text: lines.join('\n'), from, to }
}
