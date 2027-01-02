import { useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { THEMES, isUnlocked } from '../lib/themes'
import { loggedDaySet } from '../lib/stats'
import { exportJSON, exportCSV, importJSON } from '../lib/exportImport'
import ShareAI from '../components/share/ShareAI'
import { MEAL_PLAN, normalizeMealPlan, mealKcal, mealProtein } from '../lib/mealPlan'
import { todayKey } from '../lib/dates'
import { FOODS, getFoods } from '../lib/foods'
import { makePlan, normalizePlan, DEFAULT_PLAN, nextCheckin } from '../lib/plan'
import { shortLabel } from '../lib/dates'
import styles from './Settings.module.css'

function NumberSetting({ label, hint, value, min, max, step, onSave }) {
  const [draft, setDraft] = useState(String(value))
  const n = Number(draft)
  const changed = n !== value
  const valid = Number.isFinite(n) && n >= min && n <= max

  return (
    <div className={styles.row}>
      <div>
        <p className={styles.label}>{label}</p>
        {hint && <p className={styles.hint}>{hint}</p>}
      </div>
      <div className={styles.numWrap}>
        <button onClick={() => setDraft(String(Math.max(min, n - step)))} aria-label={`Decrease ${label}`}>−</button>
        <input
          inputMode="numeric"
          value={draft}
          onChange={(e) => setDraft(e.target.value.replace(/[^0-9]/g, ''))}
          aria-label={label}
        />
        <button onClick={() => setDraft(String(Math.min(max, n + step)))} aria-label={`Increase ${label}`}>+</button>
      </div>
      {changed && (
        <button className={styles.save} disabled={!valid} onClick={() => onSave(n)}>
          Save
        </button>
      )}
    </div>
  )
}

// Change the names and calories of the 5 one-tap foods.
// Past logs keep the calories they were saved with; only new taps use the new numbers.
function FoodEditor({ overrides, onSave }) {
  const current = getFoods(overrides)
  const [draft, setDraft] = useState(() => current.map((f) => ({ key: f.key, name: f.name, kcal: String(f.kcal) })))

  const changed = draft.some((d, i) => d.name !== current[i].name || Number(d.kcal) !== current[i].kcal)
  const valid = draft.every((d) => d.name.trim() && Number(d.kcal) > 0 && Number(d.kcal) < 5000)

  const update = (i, patch) => setDraft((prev) => prev.map((d, j) => (j === i ? { ...d, ...patch } : d)))

  function save() {
    const next = {}
    draft.forEach((d) => (next[d.key] = { name: d.name.trim(), kcal: Number(d.kcal) }))
    onSave(next)
  }

  return (
    <>
      <ul className={styles.foodList}>
        {draft.map((d, i) => (
          <li key={d.key}>
            <img src={FOODS[i].img} alt="" />
            <input
              value={d.name}
              onChange={(e) => update(i, { name: e.target.value })}
              aria-label={`Name for food ${i + 1}`}
            />
            <span className={styles.kcalBox}>
              <input
                inputMode="numeric"
                value={d.kcal}
                onChange={(e) => update(i, { kcal: e.target.value.replace(/[^0-9]/g, '') })}
                aria-label={`Calories for ${d.name}`}
              />
              kcal
            </span>
          </li>
        ))}
      </ul>
      {changed && (
        <button className={styles.save} disabled={!valid} onClick={save}>
          Save foods
        </button>
      )}
    </>
  )
}

// Weekdays you don't go to the gym (0 = Sunday … 6 = Saturday)
const WEEK = [
  { d: 1, l: 'Mon' },
  { d: 2, l: 'Tue' },
  { d: 3, l: 'Wed' },
  { d: 4, l: 'Thu' },
  { d: 5, l: 'Fri' },
  { d: 6, l: 'Sat' },
  { d: 0, l: 'Sun' }
]

function RestDays({ value, onSave }) {
  const toggle = (d) => onSave(value.includes(d) ? value.filter((x) => x !== d) : [...value, d])
  return (
    <div className={styles.row}>
      <div>
        <p className={styles.label}>Gym rest days</p>
        <p className={styles.hint}>These days show as rest, not as missed</p>
      </div>
      <div className={styles.dayPicks}>
        {WEEK.map((w) => (
          <button
            key={w.d}
            className={value.includes(w.d) ? styles.dayOn : ''}
            onClick={() => toggle(w.d)}
            aria-pressed={value.includes(w.d)}
          >
            {w.l}
          </button>
        ))}
      </div>
    </div>
  )
}

// "If this, then that" plans — written on a good day, shown when you tap "I'm struggling"
const EXAMPLES = [
  { when: "I'm craving something late at night", then: 'make a chai and wait 10 minutes before deciding' },
  { when: 'I skip the gym', then: 'a 10-minute walk still counts' },
  { when: 'I go over my calories', then: 'log it anyway and carry on tomorrow, the week matters more' }
]

function PlansEditor({ plans, onSave }) {
  const [list, setList] = useState(plans)
  const [when, setWhen] = useState('')
  const [then, setThen] = useState('')

  const save = (next) => {
    setList(next)
    onSave(next)
  }
  const add = (p) => save([...list, { id: crypto.randomUUID(), when: p.when.trim(), then: p.then.trim() }])

  return (
    <>
      {list.length > 0 && (
        <ul className={styles.planEdit}>
          {list.map((p) => (
            <li key={p.id}>
              <span>
                <b>If</b> {p.when} <b>→</b> {p.then}
              </span>
              <button onClick={() => save(list.filter((x) => x.id !== p.id))} aria-label="Delete plan">
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      <form
        className={styles.planForm}
        onSubmit={(e) => {
          e.preventDefault()
          if (!when.trim() || !then.trim()) return
          add({ when, then })
          setWhen('')
          setThen('')
        }}
      >
        <label>
          If…
          <input value={when} onChange={(e) => setWhen(e.target.value)} placeholder="I'm craving sweets after dinner" />
        </label>
        <label>
          Then…
          <input value={then} onChange={(e) => setThen(e.target.value)} placeholder="brush my teeth and have a chai" />
        </label>
        <button className={styles.save} disabled={!when.trim() || !then.trim()}>
          Add plan
        </button>
      </form>

      {list.length === 0 && (
        <div className={styles.examples}>
          <p className={styles.hint}>Or start with an example (you can delete it later):</p>
          {EXAMPLES.map((ex) => (
            <button key={ex.when} onClick={() => add(ex)}>
              + If {ex.when} → {ex.then}
            </button>
          ))}
        </div>
      )}
    </>
  )
}

export default function Settings({ data, care, onOpenRecap, onOpenMonth }) {
  const { settings } = data
  const loggedDays = loggedDaySet(data).size
  const planSpec = normalizePlan(settings.plan)
  const planObj = makePlan(planSpec)
  const fileRef = useRef(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function run(fn, doneText) {
    setBusy(true)
    setMsg('')
    try {
      const res = await fn()
      setMsg(typeof doneText === 'function' ? doneText(res) : doneText)
    } catch (e) {
      setMsg('Error: ' + e.message)
    } finally {
      setBusy(false)
    }
  }

  async function onImport(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!confirm(`Import "${file.name}"? Entries already in the app are kept; nothing gets deleted.`)) return
    await run(
      async () => {
        const r = await importJSON(file)
        await data.reload()
        return r
      },
      (r) =>
        `Imported ${r.food} food logs, ${r.weights} weigh-ins, ${r.steps} step days, ${r.alcohol} alcohol check-ins, ${r.gym} workouts, ${r.days} day check-ins, ${r.proud} diary entries.`
    )
  }

  return (
    <div className={styles.page}>
      <h1 className={`${styles.title} ${styles.full}`}>Settings</h1>

      <section className={styles.card}>
        <h2>Daily targets</h2>
        <NumberSetting
          key={'cap' + settings.calorie_cap}
          label="Calorie cap"
          hint="kcal per day"
          value={settings.calorie_cap}
          min={500}
          max={4000}
          step={50}
          onSave={(v) => data.updateSettings({ calorie_cap: v })}
        />
        <NumberSetting
          key={'goal' + settings.step_goal}
          label="Step goal"
          hint="steps per day"
          value={settings.step_goal}
          min={500}
          max={50000}
          step={500}
          onSave={(v) => data.updateSettings({ step_goal: v })}
        />
        <NumberSetting
          key={'gym' + settings.gym_goal}
          label="Gym goal"
          hint="sessions per week"
          value={settings.gym_goal ?? 4}
          min={1}
          max={7}
          step={1}
          onSave={(v) => data.updateSettings({ gym_goal: v })}
        />
        <RestDays value={settings.gym_rest_days ?? [0]} onSave={(v) => data.updateSettings({ gym_rest_days: v })} />
        <NumberSetting
          key={'water' + settings.water_goal}
          label="Water goal"
          hint="ml per day (250 ml a glass)"
          value={settings.water_goal ?? 3000}
          min={500}
          max={6000}
          step={250}
          onSave={(v) => data.updateSettings({ water_goal: v })}
        />
      </section>

      <section className={styles.card}>
        <h2>Weight plan</h2>
        <p className={styles.hint}>
          The dashed line on Trends{planSpec.hidden ? ' (hidden right now)' : ''}. Drawn {shortLabel(planSpec.start_date)} from {planSpec.start_weight} kg at{' '}
          {planSpec.weekly_rate != null ? `${planSpec.weekly_rate} kg/week` : `${planSpec.baseline_deficit} kcal/day`}
          {planSpec.revised_at ? ` (redrawn from your real pace on ${shortLabel(planSpec.revised_at)})` : ''}. Reaches{' '}
          {planObj.goalWeight} kg around {planObj.goalDate ? shortLabel(planObj.goalDate) : '—'}. Next check-in{' '}
          {shortLabel(nextCheckin(planSpec))}; edit or restart it from the Deeper look on Trends.
        </p>
        <NumberSetting
          label="Goal weight"
          hint="kg"
          value={Math.round(planSpec.goal_weight)}
          min={40}
          max={150}
          step={1}
          onSave={(v) => data.updateSettings({ plan: { ...planSpec, goal_weight: v } })}
        />
        {planSpec.revised_at && (
          <div className={styles.btns} style={{ gridTemplateColumns: '1fr' }}>
            <button onClick={() => data.updateSettings({ plan: { ...DEFAULT_PLAN, goal_weight: planSpec.goal_weight } })}>
              Go back to the original plan line (11 Dec, 76.5 kg)
            </button>
          </div>
        )}
      </section>

      <section className={styles.card}>
        <h2>My plans for hard moments</h2>
        <p className={styles.hint}>
          Write these on a good day. When you tap "I'm struggling" on Today, they show up in your own words.
        </p>
        <PlansEditor
          plans={Array.isArray(settings.if_then) ? settings.if_then : []}
          onSave={(v) => data.updateSettings({ if_then: v })}
        />
      </section>

      <MealPlanSettings data={data} />

      <section className={styles.card}>
        <h2>Your foods</h2>
        <p className={styles.hint}>Recipe changed? Update the calories here. Past days keep their old numbers.</p>
        <FoodEditor
          key={JSON.stringify(settings.food_overrides ?? {})}
          overrides={settings.food_overrides}
          onSave={(v) => {
            // keep drink calories (drink_… keys) when saving staple foods
            const drinkKcal = Object.fromEntries(
              Object.entries(settings.food_overrides ?? {}).filter(([k]) => k.startsWith('drink_'))
            )
            data.updateSettings({ food_overrides: { ...drinkKcal, ...v } })
          }}
        />
      </section>

      <section className={styles.card}>
        <h2>Theme</h2>
        <p className={styles.hint}>
          New themes unlock as you log more days. You've logged {loggedDays} day{loggedDays === 1 ? '' : 's'}.
        </p>
        <div className={styles.themes}>
          {THEMES.map((t) => {
            const open = isUnlocked(t, loggedDays)
            const active = settings.theme === t.key
            return (
              <button
                key={t.key}
                disabled={!open}
                className={`${styles.theme} ${active ? styles.themeOn : ''}`}
                onClick={() => data.updateSettings({ theme: t.key })}
                aria-pressed={active}
              >
                <span className={styles.swatch}>
                  {t.swatch.map((c) => (
                    <i key={c} style={{ background: c }} />
                  ))}
                </span>
                <strong>{t.name}</strong>
                <small>{open ? (active ? 'In use' : 'Tap to use') : `🔒 Unlocks at ${t.unlockAt} days`}</small>
              </button>
            )
          })}
        </div>
      </section>

      <ShareAI data={data} care={care} />

      <section className={styles.card}>
        <h2>Your data</h2>
        <p className={styles.hint}>
          Export everything as a file. A future version of this app (or a brand-new app) can import the JSON and pick
          up where you left off.
        </p>
        <div className={styles.btns}>
          <button disabled={busy} onClick={() => run(exportJSON, 'JSON exported ✓')}>Export JSON</button>
          <button disabled={busy} onClick={() => run(exportCSV, 'CSV exported ✓')}>Export CSV</button>
          <button disabled={busy} onClick={() => fileRef.current?.click()}>Import JSON</button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onImport} />
        {msg && <p className={styles.msg}>{msg}</p>}
      </section>

      <section className={styles.card}>
        <h2>Recaps</h2>
        <p className={styles.hint}>
          Your week as a little story pops up on Sundays. A quieter monthly one shows at the start of each month.
        </p>
        <div className={styles.btns} style={{ gridTemplateColumns: '1fr 1fr' }}>
          <button onClick={onOpenRecap}>✨ Weekly recap</button>
          <button onClick={onOpenMonth}>🗓️ Monthly recap</button>
        </div>
      </section>

      <button className={`${styles.signout} ${styles.full}`} onClick={() => supabase.auth.signOut()}>
        Sign out
      </button>
    </div>
  )
}

// Meal plan mode: on = Today shows your 4 plan meals to tick, with a 1,300 kcal cap on plan days
function MealPlanSettings({ data }) {
  const mp = normalizeMealPlan(data.settings.meal_plan)
  const total = MEAL_PLAN.meals.reduce((n, m) => n + mealKcal(m), 0)
  const protein = MEAL_PLAN.meals.reduce((n, m) => n + mealProtein(m), 0)
  return (
    <section className={styles.card}>
      <div className={styles.mpHead}>
        <h2>Meal plan</h2>
        <label className={styles.mpSwitch}>
          <input
            type="checkbox"
            role="switch"
            checked={mp.on}
            onChange={(e) =>
              data.updateSettings({
                meal_plan: { ...mp, on: e.target.checked, on_since: e.target.checked ? todayKey() : mp.on_since }
              })
            }
          />
          <i aria-hidden="true" />
          <span className={styles.srOnly}>Follow my meal plan</span>
        </label>
      </div>
      <p className={styles.hint}>
        {mp.on
          ? `On. Today shows your ${MEAL_PLAN.meals.length} meals to tick, and the cap is ${MEAL_PLAN.targets.kcal.toLocaleString('en-IN')} kcal on plan days.`
          : 'Off. Turn it on to tick your plan meals on Today instead of tapping foods.'}
      </p>
      <ul className={styles.mpList}>
        {MEAL_PLAN.meals.map((m) => (
          <li key={m.key}>
            <strong>{m.name}</strong> · {mealKcal(m)} kcal · {mealProtein(m)} g
          </li>
        ))}
      </ul>
      <p className={styles.hint}>
        About {total.toLocaleString('en-IN')} kcal and {protein} g protein a day (targets: up to{' '}
        {MEAL_PLAN.targets.kcal.toLocaleString('en-IN')} kcal, {MEAL_PLAN.targets.protein}+ g protein).
      </p>
    </section>
  )
}
