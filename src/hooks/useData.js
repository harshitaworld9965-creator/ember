import { useCallback, useEffect, useState } from 'react'
import { supabase, fetchAll } from '../lib/supabase'
import { todayKey, parseKey } from '../lib/dates'

const DEFAULT_SETTINGS = { calorie_cap: 1000, step_goal: 3000, gym_goal: 4, theme: 'sunrise' }

// Loads everything once, then updates local state immediately ("optimistic")
// and saves to Supabase in the background. Data is small, so this keeps the app snappy.
export function useData(session) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [foodLogs, setFoodLogs] = useState([])
  const [weights, setWeights] = useState([])
  const [steps, setSteps] = useState([])
  const [alcohol, setAlcohol] = useState([])
  const [gym, setGym] = useState([])
  const [dayMeta, setDayMeta] = useState([])
  const [proud, setProud] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  // loaded: true once your data has come in at least once. Until then the app shows a
  // "couldn't load" screen instead of empty zeros, and nothing can be saved over your real data.
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState(null)
  const [retrying, setRetrying] = useState(0) // how many times we've tried again while loading
  // The last quick add that can be undone: { key, text, run }. Shown as a 5-second toast.
  const [undo, setUndo] = useState(null)
  const offerUndo = (text, run) => setUndo({ key: crypto.randomUUID(), text, run })

  const load = useCallback(async (attempt = 0) => {
    if (!session) return
    try {
      // loading starts true and only the first load shows the loader
      const s = await supabase.from('dl_settings').select('*').maybeSingle()
      if (s.error) throw s.error
      if (!s.data) {
        const ins = await supabase.from('dl_settings').insert(DEFAULT_SETTINGS).select().single()
        if (ins.error) throw ins.error
        setSettings(ins.data)
      } else setSettings(s.data)

      const [f, w, st, a, g, m, p] = await Promise.all([
        fetchAll('dl_food_logs', 'created_at'),
        fetchAll('dl_weights', 'logged_at'),
        fetchAll('dl_steps', 'log_date'),
        fetchAll('dl_alcohol', 'log_date'),
        fetchAll('dl_gym', 'logged_at'),
        fetchAll('dl_day_meta', 'log_date'),
        // the diary loads on its own: if its table isn't set up yet, the rest of Ember still works
        fetchAll('dl_proud', 'created_at').catch(() => [])
      ])
      setFoodLogs(f)
      setWeights(w)
      setSteps(st)
      setAlcohol(a)
      setGym(g)
      setDayMeta(m)
      setProud(p)
      setLoaded(true)
      setLoadError(null)
      setRetrying(0)
    } catch (e) {
      const msg = e.message ?? String(e)
      // "JWT issued at future": a Supabase clock bug with brand-new tokens. The token starts working after a
      // few seconds, so wait and retry with the SAME token (a fresh token would restart the problem).
      // "JWT expired": get a fresh token, then retry.
      const waits = [2000, 4000, 8000, 15000, 30000, 30000, 30000, 30000, 30000, 30000] // about 3 minutes
      if (attempt < waits.length) {
        setRetrying(attempt + 1)
        if (/expired/i.test(msg)) await supabase.auth.refreshSession().catch(() => {})
        await new Promise((r) => setTimeout(r, waits[attempt]))
        return load(attempt + 1)
      }
      setRetrying(0)
      setLoadError(msg)
    } finally {
      setLoading(false)
    }
  }, [session])

  useEffect(() => {
    load()
  }, [load])

  // Reload when the app comes back to the foreground (e.g. logged on the tablet)
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [load])

  const fail = (e) => {
    const m = e.message ?? String(e)
    setError(/protein_g/.test(m) ? "Couldn't save: run supabase/add-v8.sql once in Supabase (adds protein), then try again." : m)
  }
  const retryLoad = async () => {
    setLoadError(null)
    setLoading(true)
    await load()
  }

  // Timestamp for an entry: "now" for today, midday for a past day being filled in
  const stampFor = (date) => {
    if (date === todayKey()) return new Date().toISOString()
    const d = parseKey(date)
    d.setHours(12, 0, 0, 0)
    return d.toISOString()
  }

  async function addFood({ key, name, kcal, protein = null }, date = todayKey()) {
    const row = {
      id: crypto.randomUUID(),
      log_date: date,
      food_key: key,
      name,
      kcal,
      created_at: stampFor(date)
    }
    if (protein != null) row.protein_g = protein // only plan meals send protein, so older setups keep working
    setFoodLogs((prev) => [...prev, row])
    const saved = Promise.resolve(supabase.from('dl_food_logs').insert(row)) // runs once, can be awaited twice
    offerUndo(`${name} added · ${kcal} kcal`, async () => {
      setFoodLogs((prev) => prev.filter((r) => r.id !== row.id))
      await saved // make sure the insert finished, so the delete can't run first
      const { error } = await supabase.from('dl_food_logs').delete().eq('id', row.id)
      if (error) fail(error)
    })
    const { error } = await saved
    if (error) {
      setFoodLogs((prev) => prev.filter((r) => r.id !== row.id))
      setUndo(null)
      fail(error)
    }
  }

  // Plan meals: add several food logs at once (e.g. every item of a meal), and remove several at once
  async function addFoods(items, date = todayKey(), label = null) {
    if (!items.length) return
    const stamp = stampFor(date)
    const rows = items.map((f) => ({
      id: crypto.randomUUID(),
      log_date: date,
      food_key: f.key,
      name: f.name,
      kcal: f.kcal,
      created_at: stamp,
      ...(f.protein != null ? { protein_g: f.protein } : {})
    }))
    const ids = new Set(rows.map((r) => r.id))
    setFoodLogs((prev) => [...prev, ...rows])
    const saved = Promise.resolve(supabase.from('dl_food_logs').insert(rows))
    const kcal = rows.reduce((n, r) => n + r.kcal, 0)
    offerUndo(`${label ?? rows[0].name} added · ${kcal} kcal`, async () => {
      setFoodLogs((prev) => prev.filter((r) => !ids.has(r.id)))
      await saved
      const { error } = await supabase.from('dl_food_logs').delete().in('id', [...ids])
      if (error) fail(error)
    })
    const { error } = await saved
    if (error) {
      setFoodLogs((prev) => prev.filter((r) => !ids.has(r.id)))
      setUndo(null)
      fail(error)
    }
  }

  async function removeFoods(idList) {
    if (!idList.length) return
    const ids = new Set(idList)
    const rows = foodLogs.filter((f) => ids.has(f.id))
    setFoodLogs((prev) => prev.filter((r) => !ids.has(r.id)))
    const { error } = await supabase.from('dl_food_logs').delete().in('id', idList)
    if (error) {
      setFoodLogs((prev) => [...prev, ...rows])
      fail(error)
    }
  }

  // Undo removes the most recent log of that food on that day
  async function removeLatestFood(key, date = todayKey()) {
    const mine = foodLogs.filter((f) => f.log_date === date && f.food_key === key)
    const last = mine[mine.length - 1]
    if (!last) return
    setFoodLogs((prev) => prev.filter((r) => r.id !== last.id))
    const { error } = await supabase.from('dl_food_logs').delete().eq('id', last.id)
    if (error) {
      setFoodLogs((prev) => [...prev, last])
      fail(error)
    }
  }

  async function removeFood(id) {
    const row = foodLogs.find((f) => f.id === id)
    setFoodLogs((prev) => prev.filter((r) => r.id !== id))
    const { error } = await supabase.from('dl_food_logs').delete().eq('id', id)
    if (error && row) {
      setFoodLogs((prev) => [...prev, row])
      fail(error)
    }
  }

  async function setStepsFor(log_date, value) {
    const row = { log_date, steps: value }
    setSteps((prev) => [...prev.filter((s) => s.log_date !== log_date), row])
    const { error } = await supabase.from('dl_steps').upsert(row, { onConflict: 'user_id,log_date' })
    if (error) fail(error)
  }

  // One weight per day: saving again replaces that day's weight
  async function addWeight(kg, date = todayKey()) {
    const row = { id: crypto.randomUUID(), log_date: date, logged_at: stampFor(date), kg }
    const previous = weights.filter((w) => w.log_date === date)
    setWeights((prev) => [...prev.filter((w) => w.log_date !== date), row])
    const del = await supabase.from('dl_weights').delete().eq('log_date', date)
    const ins = del.error ? del : await supabase.from('dl_weights').insert(row)
    if (ins.error) {
      // put things back the way they were
      setWeights((prev) => [...prev.filter((w) => w.id !== row.id), ...previous])
      fail(ins.error)
    }
  }

  async function removeWeight(id) {
    const row = weights.find((w) => w.id === id)
    setWeights((prev) => prev.filter((r) => r.id !== id))
    const { error } = await supabase.from('dl_weights').delete().eq('id', id)
    if (error && row) {
      setWeights((prev) => [...prev, row])
      fail(error)
    }
  }

  // value: true (alcohol-free), false (slip), null (clear)
  async function setAlcoholFor(log_date, value) {
    if (value === null) {
      setAlcohol((prev) => prev.filter((a) => a.log_date !== log_date))
      const { error } = await supabase.from('dl_alcohol').delete().eq('log_date', log_date)
      if (error) fail(error)
      return
    }
    const row = { log_date, alcohol_free: value }
    setAlcohol((prev) => [...prev.filter((a) => a.log_date !== log_date), row])
    const { error } = await supabase.from('dl_alcohol').upsert(row, { onConflict: 'user_id,log_date' })
    if (error) fail(error)
  }

  // Gym sessions are kept separate from food: burned calories never change the ring.
  async function addGym(kcal_burned, date = todayKey()) {
    const row = {
      id: crypto.randomUUID(),
      log_date: date,
      logged_at: stampFor(date),
      kcal_burned
    }
    setGym((prev) => [...prev, row])
    const saved = Promise.resolve(supabase.from('dl_gym').insert(row))
    offerUndo(`Gym session logged${kcal_burned ? ` · ≈${kcal_burned} kcal` : ''}`, async () => {
      setGym((prev) => prev.filter((r) => r.id !== row.id))
      await saved
      const { error } = await supabase.from('dl_gym').delete().eq('id', row.id)
      if (error) fail(error)
    })
    const { error } = await saved
    if (error) {
      setGym((prev) => prev.filter((r) => r.id !== row.id))
      setUndo(null)
      fail(error)
    }
  }

  async function removeGym(id) {
    const row = gym.find((g) => g.id === id)
    setGym((prev) => prev.filter((r) => r.id !== id))
    const { error } = await supabase.from('dl_gym').delete().eq('id', id)
    if (error && row) {
      setGym((prev) => [...prev, row])
      fail(error)
    }
  }

  // Day check-ins (rough day, water, meds, tags): one row per day, merged on update
  const EMPTY_DAY = { rough: false, water_ml: 0, meds_taken: false, tags: [] }
  async function updateDay(log_date, patch) {
    const existing = dayMeta.find((d) => d.log_date === log_date)
    const row = { ...EMPTY_DAY, ...existing, ...patch, log_date }
    delete row.user_id
    setDayMeta((prev) => [...prev.filter((d) => d.log_date !== log_date), row])
    const { error } = await supabase.from('dl_day_meta').upsert(row, { onConflict: 'user_id,log_date' })
    if (error) {
      setDayMeta((prev) => [...prev.filter((d) => d.log_date !== log_date), ...(existing ? [existing] : [])])
      fail(error)
    }
  }

  // ---------- Things I'm Proud Of ----------
  // A private diary: date and time are recorded automatically, unlimited entries per day.
  async function addProud(body, prompt = null) {
    const now = new Date()
    const row = {
      id: crypto.randomUUID(),
      log_date: todayKey(),
      created_at: now.toISOString(),
      updated_at: null,
      prompt,
      body,
      kept: false
    }
    setProud((prev) => [...prev, row])
    const { error } = await supabase.from('dl_proud').insert(row)
    if (error) {
      setProud((prev) => prev.filter((r) => r.id !== row.id))
      fail(error)
      return false
    }
    return true
  }

  async function updateProud(id, body) {
    const old = proud.find((r) => r.id === id)
    if (!old) return
    const patch = { body, updated_at: new Date().toISOString() }
    setProud((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)))
    const { error } = await supabase.from('dl_proud').update(patch).eq('id', id)
    if (error) {
      setProud((prev) => prev.map((r) => (r.id === id ? old : r)))
      fail(error)
    }
  }

  // "Keep close" heart. Not an edit, so it doesn't change updated_at.
  async function setProudKept(id, kept) {
    setProud((prev) => prev.map((r) => (r.id === id ? { ...r, kept } : r)))
    const { error } = await supabase.from('dl_proud').update({ kept }).eq('id', id)
    if (error) {
      setProud((prev) => prev.map((r) => (r.id === id ? { ...r, kept: !kept } : r)))
      fail(error)
    }
  }

  async function removeProud(id) {
    const row = proud.find((r) => r.id === id)
    setProud((prev) => prev.filter((r) => r.id !== id))
    const { error } = await supabase.from('dl_proud').delete().eq('id', id)
    if (error && row) {
      setProud((prev) => [...prev, row])
      fail(error)
    }
  }

  // Saves and reports back { ok, message }. If nothing was saved, the screen goes back to what's stored.
  async function updateSettings(patch) {
    setSettings((prev) => ({ ...prev, ...patch }))
    const { data: rows, error } = await supabase
      .from('dl_settings')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('user_id', session.user.id)
      .select('user_id')
    let message = null
    if (error) {
      message = /column|schema cache/i.test(error.message) && 'meal_plan' in patch
        ? "Couldn't save the meal plan: run supabase/add-v8.sql once in Supabase, then try again."
        : /column|schema cache/i.test(error.message) && 'plan' in patch
          ? "Couldn't save the plan: the plan column is missing in Supabase. Run supabase/add-v6.sql once, then try again."
          : `Couldn't save: ${error.message}`
    } else if (!rows || rows.length === 0) {
      message = "Couldn't save: Supabase didn't find your settings row. Sign out and back in, then try again."
    }
    if (message) {
      fail({ message })
      load() // show what's really stored
      return { ok: false, message }
    }
    return { ok: true }
  }

  return {
    settings,
    foodLogs,
    weights,
    steps,
    alcohol,
    gym,
    dayMeta,
    proud,
    loading,
    loaded,
    loadError,
    retrying,
    retryLoad,
    error,
    clearError: () => setError(null),
    reportError: fail,
    undo,
    offerUndo,
    clearUndo: () => setUndo(null),
    reload: load,
    addFood,
    addFoods,
    removeFoods,
    removeLatestFood,
    removeFood,
    setStepsFor,
    addWeight,
    removeWeight,
    setAlcoholFor,
    addGym,
    removeGym,
    updateDay,
    addProud,
    updateProud,
    setProudKept,
    removeProud,
    updateSettings
  }
}
