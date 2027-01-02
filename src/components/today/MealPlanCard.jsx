import { useState } from 'react'
import { MEAL_PLAN, daysSince, itemKey, mainItems, mealKcal } from '../../lib/mealPlan'
import { Check, Minus } from '../Icons'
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
  onAdd,
  onRemove,
  onSkip,
  onEggs,
  onBought,
  extraOpen,
  onToggleExtra
}) {
  const [open, setOpen] = useState({}) // which meals show their item list
  const logOf = (key) => dayFood.find((f) => f.food_key === key)
  const { targets } = MEAL_PLAN

  // A row to save for one item: "Dinner: 200 g toned curd"
  const rowFor = (meal, item) => ({ key: itemKey(meal, item), name: `${meal.name}: ${item.name}`, kcal: item.kcal, protein: item.protein })

  function mealState(meal) {
    const legacy = logOf(meal.key) // a whole meal saved before items existed: counts as everything eaten
    const items = mainItems(meal).map((it) => ({ it, log: logOf(itemKey(meal, it)) }))
    const eaten = legacy ? items.map((x) => x.it) : items.filter((x) => x.log).map((x) => x.it)
    const status = eaten.length === 0 ? 'none' : eaten.length === items.length ? 'full' : 'partial'
    return { legacy, items, eaten, status }
  }

  // Tap a meal: nothing/some eaten → log the rest; all eaten → remove all
  function toggleMeal(meal) {
    const st = mealState(meal)
    if (st.status === 'full') {
      onRemove([...(st.legacy ? [st.legacy.id] : []), ...st.items.filter((x) => x.log).map((x) => x.log.id)])
    } else {
      onAdd(st.items.filter((x) => !x.log).map((x) => rowFor(meal, x.it)), meal.name)
    }
  }

  // Tap one item inside a meal
  function toggleItem(meal, item) {
    const st = mealState(meal)
    if (st.legacy) {
      // split the old whole-meal entry into items, minus the one you didn't eat
      onRemove([st.legacy.id])
      onAdd(mainItems(meal).filter((i) => i.id !== item.id).map((i) => rowFor(meal, i)), meal.name)
      return
    }
    const log = logOf(itemKey(meal, item))
    if (log) onRemove([log.id])
    else onAdd([rowFor(meal, item)], `${meal.name}: ${item.name}`)
  }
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
          const st = mealState(m)
          const total = mealKcal(m)
          const eatenKcal = st.eaten.reduce((n, i) => n + i.kcal, 0)
          const eatenProtein = st.eaten.reduce((n, i) => n + i.protein, 0)
          const skipped = st.items.map((x) => x.it).filter((i) => !st.eaten.includes(i))
          const isOpen = !!open[m.key]
          return (
            <li key={m.key} className={`${styles.meal} ${st.status !== 'none' ? styles.done : ''}`}>
              <div className={styles.mealRow}>
                <button
                  className={styles.tick}
                  onClick={() => toggleMeal(m)}
                  aria-pressed={st.status === 'full' ? true : st.status === 'partial' ? 'mixed' : false}
                  aria-label={`${st.status === 'full' ? 'Untick' : 'Tick'} ${m.name}, ${total} kcal`}
                >
                  <span className={`${styles.box} ${st.status === 'partial' ? styles.boxPartial : ''}`}>
                    {st.status === 'full' && <Check size={16} />}
                    {st.status === 'partial' && <Minus size={16} />}
                  </span>
                  <span className={styles.mealText}>
                    <strong>{m.name}</strong>
                    <small>
                      {st.status === 'partial' ? (
                        <>
                          {st.eaten.map((i) => i.name).join(' + ')}
                          <span className={styles.skipped}> · skipped {skipped.map((i) => i.name).join(', ')}</span>
                        </>
                      ) : (
                        mainItems(m).map((i) => i.name).join(' + ')
                      )}
                    </small>
                  </span>
                  <span className={styles.nums}>
                    {st.status === 'partial' ? `${eatenKcal} / ${total}` : total} kcal
                    <small>{fmt(st.status === 'partial' ? eatenProtein : mainItems(m).reduce((n, i) => n + i.protein, 0))} g</small>
                  </span>
                </button>
                <button
                  className={`${styles.more} ${isOpen ? styles.moreOpen : ''}`}
                  onClick={() => setOpen((o) => ({ ...o, [m.key]: !o[m.key] }))}
                  aria-expanded={isOpen}
                  aria-label={`${isOpen ? 'Hide' : 'Show'} ${m.name} items`}
                >
                  ▾
                </button>
              </div>

              {isOpen && (
                <ul className={styles.items}>
                  {mainItems(m).map((it) => {
                    const on = st.eaten.includes(it)
                    return (
                      <li key={it.id}>
                        <button className={`${styles.item} ${on ? styles.itemOn : ''}`} onClick={() => toggleItem(m, it)} aria-pressed={on}>
                          <span className={styles.itemBox}>{on && <Check size={12} />}</span>
                          <span className={styles.itemName}>{it.name}</span>
                          <span className={styles.itemNums}>
                            {it.kcal} kcal · {fmt(it.protein)} g
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}

              {m.items
                .filter((it) => it.optional)
                .map((it) => {
                  const log = logOf(itemKey(m, it))
                  return (
                    <button
                      key={it.id}
                      className={`${styles.addon} ${log ? styles.addonOn : ''}`}
                      onClick={() =>
                        log ? onRemove([log.id]) : onAdd([rowFor(m, it)], `${m.name}: ${it.name}`)
                      }
                      aria-pressed={!!log}
                    >
                      {it.name} · {it.kcal} kcal
                    </button>
                  )
                })}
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
