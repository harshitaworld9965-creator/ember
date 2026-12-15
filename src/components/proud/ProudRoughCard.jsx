import { useState } from 'react'
import { pickProud, fullDate } from '../../lib/proud'
import styles from '../../pages/Proud.module.css'

// Shown on Today when rough-day mode is on (and there's at least one entry).
export default function ProudRoughCard({ entries, onOpen }) {
  const [entry, setEntry] = useState(() => pickProud(entries))
  if (!entry) return null

  return (
    <section className={styles.roughCard} aria-label="A moment you kept">
      <div className={styles.roughTop}>
        <span className={styles.roughLabel}>🫙 A moment you kept</span>
        {entries.length > 1 && (
          <button className={styles.roughAnother} onClick={() => setEntry(pickProud(entries, entry.id))}>
            ↻ Another
          </button>
        )}
      </div>
      <button className={styles.roughBody} onClick={() => onOpen(entry)}>
        <span className={styles.roughText}>{entry.body}</span>
        <span className={styles.roughDate}>{fullDate(entry.created_at)}</span>
      </button>
    </section>
  )
}
