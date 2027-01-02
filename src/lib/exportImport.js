import { supabase, fetchAll } from './supabase'

export const SCHEMA_VERSION = 1

// Strip user_id so the file can be imported into any future app / account.
const clean = (rows) => rows.map(({ user_id, ...rest }) => rest)

export async function buildExport() {
  const [settings, foodLogs, weights, steps, alcohol, gym, dayMeta, proud, careItems, careDays, careSleep] = await Promise.all([
    supabase.from('dl_settings').select('*').maybeSingle(),
    fetchAll('dl_food_logs', 'created_at'),
    fetchAll('dl_weights', 'logged_at'),
    fetchAll('dl_steps', 'log_date'),
    fetchAll('dl_alcohol', 'log_date'),
    fetchAll('dl_gym', 'logged_at'),
    fetchAll('dl_day_meta', 'log_date'),
    fetchAll('dl_proud', 'created_at').catch(() => []),
    // Care (shared with Lumi & Mimi)
    fetchAll('routine_items', 'position').catch(() => []),
    fetchAll('day_entries', 'day').catch(() => []),
    fetchAll('sleep_chunks', 'start_at').catch(() => [])
  ])
  const s = settings.data ?? {}
  return {
    app: 'daily-log',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    settings: {
      calorie_cap: s.calorie_cap,
      step_goal: s.step_goal,
      gym_goal: s.gym_goal,
      theme: s.theme,
      food_overrides: s.food_overrides,
      water_goal: s.water_goal,
      if_then: s.if_then,
      gym_rest_days: s.gym_rest_days,
      plan: s.plan,
      meal_plan: s.meal_plan
    },
    foodLogs: clean(foodLogs),
    weights: clean(weights),
    steps: clean(steps),
    alcohol: clean(alcohol),
    gym: clean(gym),
    dayMeta: clean(dayMeta),
    proud: clean(proud),
    care: { items: clean(careItems), days: clean(careDays), sleep: clean(careSleep) }
  }
}

function download(filename, text, type) {
  const blob = new Blob([text], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

const stamp = () => new Date().toISOString().slice(0, 10)

export async function exportJSON() {
  const data = await buildExport()
  download(`ember-${stamp()}.json`, JSON.stringify(data, null, 2), 'application/json')
}

// One "long" CSV that opens nicely in Google Sheets / Excel.
export async function exportCSV() {
  const d = await buildExport()
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const lines = [['type', 'date', 'time', 'label', 'value'].join(',')]
  for (const f of d.foodLogs) lines.push(['food', f.log_date, f.created_at, f.name, f.kcal].map(esc).join(','))
  for (const w of d.weights) lines.push(['weight', w.log_date, w.logged_at, 'kg', w.kg].map(esc).join(','))
  for (const s of d.steps) lines.push(['steps', s.log_date, '', 'steps', s.steps].map(esc).join(','))
  for (const a of d.alcohol)
    lines.push(['alcohol', a.log_date, '', 'alcohol_free', a.alcohol_free].map(esc).join(','))
  for (const g of d.gym) lines.push(['gym', g.log_date, g.logged_at, 'kcal_burned', g.kcal_burned ?? ''].map(esc).join(','))
  for (const m of d.dayMeta) {
    if (m.rough) lines.push(['rough_day', m.log_date, '', 'rough', true].map(esc).join(','))
    if (m.water_ml) lines.push(['water', m.log_date, '', 'ml', m.water_ml].map(esc).join(','))
    if (m.meds_taken) lines.push(['meds', m.log_date, '', 'taken', true].map(esc).join(','))
    for (const t of m.tags ?? []) lines.push(['tag', m.log_date, '', t, ''].map(esc).join(','))
  }
  for (const p of d.proud ?? []) lines.push(['proud', p.log_date, p.created_at, p.prompt ?? '', p.body].map(esc).join(','))
  download(`ember-${stamp()}.csv`, lines.join('\n'), 'text/csv')
}

// Import a JSON export. Existing rows with the same id/date are kept (no duplicates).
export async function importJSON(file) {
  const data = JSON.parse(await file.text())
  // The app id stays 'daily-log' so exports from before the Ember rename still import
  if (data.app !== 'daily-log' || !data.schemaVersion) throw new Error('This is not an Ember export file.')
  if (data.schemaVersion > SCHEMA_VERSION) throw new Error('This file is from a newer version of the app.')

  const chunks = (arr, n = 500) => {
    const out = []
    for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n))
    return out
  }
  const run = async (table, rows, onConflict) => {
    for (const part of chunks(rows ?? [])) {
      const { error } = await supabase.from(table).upsert(part, { onConflict, ignoreDuplicates: true })
      if (error) throw error
    }
  }

  await run('dl_food_logs', data.foodLogs, 'id')
  await run('dl_weights', data.weights, 'id')
  await run('dl_steps', data.steps, 'user_id,log_date')
  await run('dl_alcohol', data.alcohol, 'user_id,log_date')
  await run('dl_gym', data.gym, 'id') // older exports have no gym — that's fine
  await run('dl_day_meta', data.dayMeta, 'user_id,log_date')
  await run('dl_proud', data.proud, 'id') // older exports have no diary — that's fine
  // Care tables may not exist yet (add-v7.sql); don't let that stop the rest of the import
  try {
    await run('routine_items', data.care?.items, 'id')
    await run('day_entries', data.care?.days, 'user_id,day')
    await run('sleep_chunks', data.care?.sleep, 'id')
  } catch (e) {
    console.warn('Care data not imported:', e.message)
  }
  if (data.settings) {
    const { error } = await supabase.from('dl_settings').upsert(data.settings, { onConflict: 'user_id' })
    if (error) throw error
  }

  return {
    food: data.foodLogs?.length ?? 0,
    weights: data.weights?.length ?? 0,
    steps: data.steps?.length ?? 0,
    alcohol: data.alcohol?.length ?? 0,
    gym: data.gym?.length ?? 0,
    days: data.dayMeta?.length ?? 0,
    proud: data.proud?.length ?? 0
  }
}
