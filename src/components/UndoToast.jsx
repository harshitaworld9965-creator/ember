import { useEffect, useRef } from 'react'
import styles from '../App.module.css'

// "Daal chawal added · 350 kcal   Undo" — disappears after 5 seconds.
export default function UndoToast({ item, onDone }) {
  const done = useRef(onDone)
  done.current = onDone
  // timer restarts only when a new item arrives, not on every re-render
  useEffect(() => {
    if (!item) return
    const t = setTimeout(() => done.current(), 5000)
    return () => clearTimeout(t)
  }, [item])

  if (!item) return null
  return (
    <div className={styles.undo} role="status" key={item.key}>
      <span>{item.text}</span>
      <button
        onClick={() => {
          item.run()
          onDone()
        }}
      >
        Undo
      </button>
      <i className={styles.undoTimer} aria-hidden="true" />
    </div>
  )
}
