import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import styles from './Modal.module.css'

// Bottom sheet used for steps, weight, gym and "other food" entry.
// It's rendered with a portal straight into <body>, so it always covers the whole
// screen — even when opened from inside a card that has a blur effect
// (backdrop-filter would otherwise trap it inside that card).
export default function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    // stop the page behind from scrolling while the sheet is open
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  return createPortal(
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className={styles.handle} />
        <div className={styles.head}>
          <h2>{title}</h2>
          <button onClick={onClose} aria-label="Close" className={styles.close}>✕</button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  )
}
