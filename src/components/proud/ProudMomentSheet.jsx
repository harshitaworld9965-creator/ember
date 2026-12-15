import { useState } from 'react'
import Modal from '../Modal'
import { pickProud, fullDate, timeOf } from '../../lib/proud'
import styles from '../../pages/Proud.module.css'

// "A moment you kept" — one random past entry, used on the Proud page,
// in the "I'm struggling" sheet, and from the rough-day card on Today.
export default function ProudMomentSheet({ entries, first = null, onClose }) {
  const [entry, setEntry] = useState(() => first ?? pickProud(entries))
  if (!entry) return null

  return (
    <Modal title="A moment you kept" onClose={onClose}>
      <div className={styles.memory} key={entry.id}>
        <p className={styles.memoryDate}>
          {fullDate(entry.created_at)} · {timeOf(entry.created_at)}
          {entry.kept && <span className={styles.memoryKept}> · ♥ kept close</span>}
        </p>
        {entry.prompt && <p className={styles.memoryPrompt}>{entry.prompt}</p>}
        <p className={styles.memoryBody}>{entry.body}</p>
      </div>
      <p className={styles.sheetHint}>You did this. It still counts.</p>
      {entries.length > 1 && (
        <button className={styles.primary} onClick={() => setEntry(pickProud(entries, entry.id))}>
          Show me another
        </button>
      )}
    </Modal>
  )
}
