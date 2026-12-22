import { useState } from 'react'
import Modal from '../Modal'
import modal from '../Modal.module.css'
import styles from './Today.module.css'
import { Undo, Plus } from '../Icons'

export default function FoodGrid({ foods, todayLogs, onAdd, onUndo, onRemove }) {
  const [pulse, setPulse] = useState(null) // which card just got tapped
  const [otherOpen, setOtherOpen] = useState(false)

  const countFor = (key) => todayLogs.filter((f) => f.food_key === key).length
  // Even number of foods (like 6): every card is wide, 2 per row.
  // Odd number (like 5): 2 wide cards on top, then rows of 3 smaller ones.
  const wide = (i) => foods.length % 2 === 0 || i < 2

  function tap(food) {
    onAdd({ key: food.key, name: food.name, kcal: food.kcal })
    setPulse({ key: food.key, n: Date.now() })
    navigator.vibrate?.(12)
  }

  return (
    <section>
      <div className={styles.foodGrid}>
        {foods.map((food, i) => {
          const count = countFor(food.key)
          return (
            <div
              key={food.key}
              className={`${styles.food} ${count > 0 ? styles.foodLogged : ''} ${wide(i) ? styles.foodWide : ''}`}
            >
              <button
                className={styles.foodTap}
                onClick={() => tap(food)}
                aria-label={`Log ${food.name}, ${food.kcal} kcal`}
              >
                <span className={`${styles.foodArt} ${styles['tint_' + food.tint]}`}>
                  <img
                    key={pulse?.key === food.key ? pulse.n : food.key}
                    src={food.img}
                    alt=""
                    className={`${styles.foodImg} ${pulse?.key === food.key ? styles.pop : ''}`}
                  />
                </span>
                <span className={styles.foodText}>
                  <span className={styles.foodName}>{food.name}</span>
                  <span className={styles.foodKcal}>{food.kcal} kcal</span>
                </span>
              </button>
              {count > 0 && (
                <div className={styles.foodCount}>
                  <span>×{count}</span>
                  <button onClick={() => onUndo(food.key)} aria-label={`Undo one ${food.name}`}>
                    <Undo size={13} />
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      <button className={styles.otherBtn} onClick={() => setOtherOpen(true)}>
        <Plus size={16} /> Something else
      </button>

      {todayLogs.some((f) => f.food_key === 'other') && (
        <ul className={styles.otherList}>
          {todayLogs
            .filter((f) => f.food_key === 'other')
            .map((f) => (
              <li key={f.id}>
                <span>
                  {f.name} · {f.kcal} kcal
                </span>
                <button onClick={() => onRemove(f.id)} aria-label={`Remove ${f.name}`}>
                  ✕
                </button>
              </li>
            ))}
        </ul>
      )}

      {otherOpen && (
        <OtherFoodSheet
          onClose={() => setOtherOpen(false)}
          onSave={(name, kcal) => {
            onAdd({ key: 'other', name, kcal })
            setOtherOpen(false)
          }}
        />
      )}
    </section>
  )
}

function OtherFoodSheet({ onClose, onSave }) {
  const [name, setName] = useState('')
  const [kcal, setKcal] = useState('')
  const valid = name.trim() && Number(kcal) > 0

  return (
    <Modal title="Log something else" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) onSave(name.trim(), Math.round(Number(kcal)))
        }}
      >
        <input
          className={modal.field}
          placeholder="What was it?"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          className={modal.field}
          style={{ marginTop: 10 }}
          placeholder="Calories"
          inputMode="numeric"
          value={kcal}
          onChange={(e) => setKcal(e.target.value.replace(/[^0-9]/g, ''))}
        />
        <button className={modal.primary} disabled={!valid}>
          Add
        </button>
      </form>
    </Modal>
  )
}
