import Modal from '../Modal'
import modal from '../Modal.module.css'
import styles from './Today.module.css'

// "Help, I'm struggling" — shows your own if-then plans, written on a good day
export default function StrugglingSheet({ plans, rough, onRough, onClose, onEdit }) {
  return (
    <Modal title="You wrote these for moments like this" onClose={onClose}>
      {plans.length ? (
        <ul className={styles.planList}>
          {plans.map((p) => (
            <li key={p.id}>
              <span className={styles.planIf}>If {p.when}</span>
              <span className={styles.planThen}>→ {p.then}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.sheetHint} style={{ fontSize: 14 }}>
          You haven't written any plans yet. Add a few in Settings on a good day, so they're here when you need them.
        </p>
      )}

      <p className={styles.sheetHint} style={{ fontSize: 14, marginTop: 16 }}>
        One hard moment doesn't undo the week. Do the smallest next thing.
      </p>

      {!rough && (
        <button
          className={modal.primary}
          onClick={onRough}
        >
          🌧 Turn on rough day mode
        </button>
      )}
      <button className={styles.textBtn} style={{ margin: '14px auto 0' }} onClick={onEdit}>
        {plans.length ? 'Edit my plans' : 'Write my plans'}
      </button>
    </Modal>
  )
}
