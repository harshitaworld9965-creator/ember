import { useState } from 'react'
import Modal from '../Modal'
import modal from '../Modal.module.css'
import styles from './Today.module.css'
import runner from '../../assets/illustrations/runner.webp'

export default function StepsRow({ steps, goal, onSave }) {
  const [open, setOpen] = useState(false)
  const frac = goal > 0 ? Math.min(1, steps / goal) : 0
  const done = steps >= goal

  return (
    <section className={`${styles.card} ${styles.steps}`}>
      <div className={styles.stepsMain}>
        <div className={styles.stepsTop}>
          <p className={styles.stepsValue}>
            <strong>{steps.toLocaleString('en-IN')}</strong>
            <span>/ {goal.toLocaleString('en-IN')} steps</span>
          </p>
          <button className={styles.pencil} onClick={() => setOpen(true)} aria-label="Edit steps">
            ✎
          </button>
        </div>
        <div className={styles.bar}>
          <div className={styles.barFill} style={{ width: `${frac * 100}%` }} />
        </div>
        {done && <p className={styles.goalHit}>Goal hit! 🎉</p>}
      </div>
      <img src={runner} alt="" className={styles.runner} />

      {open && (
        <StepsSheet
          initial={steps}
          onClose={() => setOpen(false)}
          onSave={(v) => {
            onSave(v)
            setOpen(false)
          }}
        />
      )}
    </section>
  )
}

function StepsSheet({ initial, onClose, onSave }) {
  const [value, setValue] = useState(initial ? String(initial) : '')

  return (
    <Modal title="Steps" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onSave(Number(value || 0))
        }}
      >
        <input
          className={modal.field}
          inputMode="numeric"
          placeholder="e.g. 3200"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/[^0-9]/g, ''))}
          autoFocus
        />
        <button className={modal.primary}>Save</button>
      </form>
    </Modal>
  )
}
