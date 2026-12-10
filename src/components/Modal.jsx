import { useEffect } from 'react'
import styles from './Modal.module.css'

// Bottom sheet used for steps, weight and "other food" entry.
export default function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className={styles.handle} />
        <div className={styles.head}>
          <h2>{title}</h2>
          <button onClick={onClose} aria-label="Close" className={styles.close}>✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}
