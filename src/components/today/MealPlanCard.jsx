import { MEAL_PLAN, daysSince } from '../../lib/mealPlan'
import { Check } from '../Icons'
import styles from './MealPlan.module.css'

const fmt = (n) => (Math.round(n * 10) / 10).toLocaleString('en-IN')

/*
  Today's plan: 4 meals to tick. Ticking saves the meal as a food log (kcal + protein),
  so the ring, week budget and Trends all count it. Extras still go in "+ Something else".
*/
export default function MealPlanCard({
  dayFood,
  kcal,
  protein,
  isToday,
  mp,
  onTick,
  onUntick,
  onSkip,
  onEggs,
  onBought,
  extraOpen,
  onToggleExtra
}) {
  const logOf = (key) => dayFood.find((f) => f.food_key === key)
  const { targets } = MEAL_PLAN
  const pFrac = Math.min(1, protein / targets.protein)

  const eggDays = daysSince(mp.eggs_at)
  const eggsDue = eggDays == null || eggDays >= MEAL_PLAN.eggs.everyDays

  return (
    <section className={styles.card}>
      <div className={styles.head}>
        <h2 className={styles.title}>Today's plan</h2>
        <span className={styles.total}>
          <strong>{kcal.toLocaleString('en-IN')}</strong> / {targets.kcal.toLocaleString('en-IN')} kcal
        </span>
      </div>

      <div className={styles.protein}>
        <span>
          Protein <strong>{fmt(protein)}</strong> / {targets.protein} g
        </span>
        <div className={styles.pBar}>
          <div className={`${styles.pFill} ${protein >= targets.protein ? styles.pDone : ''}`} style={{ width: `${pFrac * 100}%` }} />
        </div>
      </div>

      <ul className={styles.meals}>
        {MEAL_PLAN.meals.map((m) => {
          const log = logOf(m.key)
          const addon = m.addon ? logOf(m.addon.key) : null
          return (
            <li key={m.key} className={`${styles.meal} ${log ? styles.done : ''}`}>
              <button
                className={styles.tick}
                onClick={() => (log ? onUntick(log.id) : onTick(m))}
                aria-pressed={!!log}
                aria-label={`${log ? 'Untick' : 'Tick'} ${m.name}, ${m.kcal} kcal, ${m.protein} g protein`}
              >
                <span className={styles.box}>{log && <Check size={16} />}</span>
                <span className={styles.mealText}>
                  <strong>{m.name}</strong>
                  <small>{m.items}</small>
                </span>
                <span className={styles.nums}>
                  {m.kcal} kcal
                  <small>{fmt(m.protein)} g</small>
                </span>
              </button>
              {m.addon && (
                <button
                  className={`${styles.addon} ${addon ? styles.addonOn : ''}`}
                  onClick={() => (addon ? onUntick(addon.id) : onTick(m.addon))}
                  aria-pressed={!!addon}
                >
                  {m.addon.label} · {m.addon.kcal} kcal
                </button>
              )}
            </li>
          )
        })}
      </ul>

      {isToday && (
        <div className={styles.prep}>
          <button
            className={`${styles.pill} ${eggsDue ? styles.due : ''}`}
            onClick={onEggs}
            title={eggDays === 0 ? 'Tap again to undo' : undefined}
          >
            🥚{' '}
            {eggDays === 0
              ? `Boiled ${MEAL_PLAN.eggs.batch} eggs today ✓`
              : eggsDue
                ? `Time to boil ${MEAL_PLAN.eggs.batch} eggs · tap when done`
                : `Eggs boiled ${eggDays === 1 ? 'yesterday' : `${eggDays} days ago`}`}
          </button>
          {MEAL_PLAN.shopping.map((item) => {
            const d = daysSince(mp.bought[item.key])
            const due = d == null || d >= item.everyDays
            return (
              <button
                key={item.key}
                className={`${styles.pill} ${due ? styles.due : ''}`}
                onClick={() => onBought(item.key)}
                title={d === 0 ? 'Tap again to undo' : 'Tap when you buy it'}
              >
                {d === 0
                  ? `${item.label} bought ✓`
                  : d == null
                    ? `${item.label} · tap when bought`
                    : due
                      ? `Buy ${item.label.toLowerCase()}`
                      : `${item.label} · day ${d + 1} of ${item.everyDays}`}
              </button>
            )
          })}
        </div>
      )}

      <div className={styles.foot}>
        <button className={styles.extra} onClick={onToggleExtra} aria-expanded={extraOpen}>
          {extraOpen ? '− Hide my foods' : '+ Add other food'}
        </button>
        <button className={styles.skip} onClick={onSkip}>
          Not following it today
        </button>
      </div>
    </section>
  )
}
