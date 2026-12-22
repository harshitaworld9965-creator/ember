import { useState } from 'react'
import Modal from '../Modal'
import modal from '../Modal.module.css'
import styles from './Today.module.css'
import scale from '../../assets/illustrations/scale.webp'
import Sparkline from '../Sparkline'
import calm from './Checkins.module.css'
import { Plus, Pencil } from '../Icons'

// One weight per day. Saving again replaces it, so you decide which number counts.
export default function WeightCard({ isToday, todayLowest, todayEntries, last7, onAdd, onRemove }) {
  const [open, setOpen] = useState(false)
  const current = todayEntries[todayEntries.length - 1] ?? null // latest entry that day

  return (
    <section className={`${styles.card} ${styles.row3}`}>
      <img src={scale} alt="" className={styles.cardArt} />
      <div className={styles.rowMid}>
        <p className={styles.small}>{isToday ? "Today's weight" : 'Weight that day'}</p>
        <p className={styles.big}>
          {todayLowest != null ? (
            <>
              {todayLowest.toFixed(1)} <span>kg</span>
            </>
          ) : (
            '—'
          )}
        </p>
        <button className={current ? calm.soft : calm.primary} onClick={() => setOpen(true)}>
          {current ? (
            <>
              <Pencil size={15} /> Update
            </>
          ) : (
            <>
              <Plus size={16} /> Check in
            </>
          )}
        </button>
      </div>
      <div className={styles.rowRight}>
        <p className={styles.small}>7-day trend</p>
        <Sparkline values={last7} />
      </div>

      {open && (
        <WeightSheet
          current={current}
          onClose={() => setOpen(false)}
          onSave={(kg) => {
            onAdd(kg)
            setOpen(false)
          }}
          onRemove={(id) => {
            onRemove(id)
            setOpen(false)
          }}
        />
      )}
    </section>
  )
}

function WeightSheet({ current, onClose, onSave, onRemove }) {
  const [value, setValue] = useState(current ? String(Number(current.kg)) : '')
  const kg = Number(value)
  const valid = kg > 20 && kg < 300

  return (
    <Modal title={current ? 'Update weight' : 'Weight check-in'} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) onSave(Math.round(kg * 100) / 100)
        }}
      >
        <input
          className={modal.field}
          inputMode="decimal"
          placeholder="kg, e.g. 68.4"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/[^0-9.]/g, ''))}
        />
        <p className={styles.sheetHint}>One weight per day: saving again replaces it.</p>
        <button className={modal.primary} disabled={!valid}>
          Save
        </button>
      </form>

      {current && (
        <button className={styles.textBtn} style={{ margin: '14px auto 0' }} onClick={() => onRemove(current.id)}>
          Delete this day's weight
        </button>
      )}
    </Modal>
  )
}
