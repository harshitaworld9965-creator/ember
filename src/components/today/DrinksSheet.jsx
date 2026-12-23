import { useState } from 'react'
import Modal from '../Modal'
import { Plus, Minus, Pencil, Check } from '../Icons'
import { drinkSummary } from '../../lib/drinks'
import styles from './Checkins.module.css'

// Optional: what you drank, and its calories. Every + is saved straight away
// (and counts in the food ring); − takes the last one of that drink back off.
export default function DrinksSheet({ drinks, dayLogs, onAdd, onRemoveOne, onSetKcal, onClose }) {
  const [editing, setEditing] = useState(null) // drink key whose kcal is being changed
  const [kcalText, setKcalText] = useState('')
  const sum = drinkSummary(dayLogs)
  const countOf = (key) => dayLogs.filter((l) => l.food_key === key).length

  return (
    <Modal title="What did you drink?" onClose={onClose}>
      <p className={styles.sheetNote}>Optional. These count in your calories for the day, like food.</p>

      <ul className={styles.drinkList}>
        {drinks.map((d) => {
          const n = countOf(d.key)
          return (
            <li key={d.key} className={styles.drinkRow}>
              <div className={styles.text}>
                <strong>{d.name}</strong>
                {editing === d.key ? (
                  <form
                    className={styles.kcalEdit}
                    onSubmit={(e) => {
                      e.preventDefault()
                      const v = Number(kcalText)
                      if (v > 0 && v < 2000) onSetKcal(d.key, v)
                      setEditing(null)
                    }}
                  >
                    <input
                      autoFocus
                      inputMode="numeric"
                      value={kcalText}
                      onChange={(e) => setKcalText(e.target.value.replace(/[^0-9]/g, ''))}
                      aria-label={`Calories for one ${d.name}`}
                    />
                    <span>kcal each</span>
                    <button className={styles.icon} aria-label="Save calories">
                      <Check size={15} />
                    </button>
                  </form>
                ) : (
                  <button
                    className={styles.kcalBtn}
                    onClick={() => {
                      setEditing(d.key)
                      setKcalText(String(d.kcal))
                    }}
                  >
                    {d.kcal} kcal each · {d.hint} <Pencil size={12} />
                  </button>
                )}
              </div>
              <div className={styles.counter}>
                <button
                  className={styles.icon}
                  disabled={n === 0}
                  onClick={() => onRemoveOne(d.key)}
                  aria-label={`One less ${d.name}`}
                >
                  <Minus size={16} />
                </button>
                <span className={styles.count}>{n}</span>
                <button className={styles.soft} onClick={() => onAdd(d)} aria-label={`Add a ${d.name}`}>
                  <Plus size={16} />
                </button>
              </div>
            </li>
          )
        })}
      </ul>

      <div className={styles.drinkTotal}>
        <span>{sum.count === 0 ? 'Nothing added' : `${sum.count} ${sum.count === 1 ? 'drink' : 'drinks'}`}</span>
        <strong>{sum.kcal ? `${sum.kcal.toLocaleString('en-IN')} kcal` : ''}</strong>
      </div>

      <button className={`${styles.primary} ${styles.wide}`} onClick={onClose}>
        Done
      </button>
    </Modal>
  )
}
