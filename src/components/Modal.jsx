import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import styles from './Modal.module.css'

// Bottom sheet used for steps, weight, gym and "other food" entry.
// - Rendered with a portal straight into <body>, so it always covers the whole screen
//   (a card's blur effect would otherwise trap it inside that card).
// - Watches the on-screen keyboard (via visualViewport) and lifts itself above it,
//   so the Save button is never hidden behind the keyboard on phones or tablets.
export default function Modal({ title, onClose, children }) {
  const [keyboard, setKeyboard] = useState(0) // px of screen covered by the keyboard
  const [visibleH, setVisibleH] = useState(null) // px of screen still visible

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

  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const update = () => {
      // whatever part of the window isn't in the visual viewport is the keyboard
      const covered = Math.max(0, window.innerHeight - vv.height - vv.offsetTop)
      setKeyboard(covered > 80 ? covered : 0) // ignore tiny toolbar changes
      setVisibleH(vv.height)
    }
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
    }
  }, [])

  return createPortal(
    <div className={styles.backdrop} style={{ bottom: keyboard }} onClick={onClose}>
      <div
        className={styles.sheet}
        style={visibleH ? { maxHeight: Math.round(visibleH * 0.9) } : undefined}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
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
