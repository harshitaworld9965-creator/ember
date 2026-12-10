import { useState } from 'react'
import Modal from '../Modal'
import modal from '../Modal.module.css'
import styles from './Today.module.css'
import scale from '../../assets/illustrations/scale.webp'
import Sparkline from '../Sparkline'

export default function WeightCard({ isToday, todayLowest, todayEntries, last7, onAdd, onRemove }) {
  const [open, setOpen] = useState(false)

  return (
    <section className={`${styles.card} ${styles.tint_weight} ${styles.row3}`}>
      <img src={scale} alt="" className={styles.cardArt} />
      <div className={styles.rowMid}>
        <p className={styles.small}>{isToday ? "Today's lowest" : 'Lowest that day'}</p>
        <p className={styles.big}>
          {todayLowest != null ? (
            <>
              {todayLowest.toFixed(1)} <span>kg</span>
            </>
          ) : (
            '—'
          )}
        </p>
        <button className={styles.pill} onClick={() => setOpen(true)}>
          + Check in
        </button>
      </div>
      <div className={styles.rowRight}>
        <p className={styles.small}>7-day trend</p>
        <Sparkline values={last7} />
      </div>

      {open && (
        <WeightSheet
          entries={todayEntries}
          onClose={() => setOpen(false)}
          onAdd={(kg) => {
            onAdd(kg)
            setOpen(false)
          }}
          onRemove={onRemove}
        />
      )}
    </section>
  )
}

function WeightSheet({ entries, onClose, onAdd, onRemove }) {
  const [value, setValue] = useState('')
  const kg = Number(value)
  const valid = kg > 20 && kg < 300

  return (
    <Modal title="Weight check-in" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) onAdd(Math.round(kg * 100) / 100)
        }}
      >
        <input
          className={modal.field}
          inputMode="decimal"
          placeholder="kg, e.g. 68.4"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/[^0-9.]/g, ''))}
          autoFocus
        />
        <button className={modal.primary} disabled={!valid}>
          Save check-in
        </button>
      </form>

      {entries.length > 0 && (
        <>
          <p className={styles.sheetLabel}>Check-ins that day</p>
          <ul className={styles.entryList}>
            {entries.map((w) => (
              <li key={w.id}>
                <span>
                  {new Date(w.logged_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
                </span>
                <strong>{Number(w.kg).toFixed(1)} kg</strong>
                <button onClick={() => onRemove(w.id)} aria-label="Delete check-in">
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Modal>
  )
}
