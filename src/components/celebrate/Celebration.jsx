import { useEffect, useRef, useState } from 'react'
import { pendingCelebrations, markSeen } from '../../lib/milestones'
import styles from './Celebration.module.css'

// Watches your data; when you cross a milestone it shows a card with confetti.
export default function Celebration({ data }) {
  const [queue, setQueue] = useState([])
  const { foodLogs, weights, steps, alcohol, gym, dayMeta, settings } = data

  useEffect(() => {
    const pending = pendingCelebrations(data)
    if (!pending.length) return
    setQueue((q) => {
      const known = new Set(q.map((c) => c.id))
      return [...q, ...pending.filter((c) => !known.has(c.id))]
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [foodLogs, weights, steps, alcohol, gym, dayMeta, settings.gym_goal])

  const current = queue[0]
  if (!current) return null

  function close() {
    markSeen(current.ids)
    setQueue((q) => q.slice(1))
  }

  return (
    <div className={styles.backdrop} onClick={close}>
      <Confetti key={current.id} />
      <div className={styles.card} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className={styles.emoji}>{current.emoji}</div>
        <h2>{current.title}</h2>
        <p>{current.text}</p>
        {current.theme ? (
          <div className={styles.btns}>
            <button
              className={styles.primary}
              onClick={() => {
                data.updateSettings({ theme: current.theme })
                close()
              }}
            >
              Try it now
            </button>
            <button className={styles.secondary} onClick={close}>
              Later
            </button>
          </div>
        ) : (
          <button className={styles.primary} onClick={close}>
            Yay! 🎉
          </button>
        )}
      </div>
    </div>
  )
}

// Lightweight canvas confetti — no library needed
function Confetti() {
  const ref = useRef(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const W = (canvas.width = innerWidth * dpr)
    const H = (canvas.height = innerHeight * dpr)
    const css = getComputedStyle(document.documentElement)
    const colors = ['--accent', '--accent-2', '--dot', '--danger'].map((v) => css.getPropertyValue(v).trim() || '#f97316')
    colors.push('#facc15', '#38bdf8')

    const bits = Array.from({ length: 140 }, () => ({
      x: W / 2 + (Math.random() - 0.5) * W * 0.3,
      y: H * 0.45,
      vx: (Math.random() - 0.5) * 18 * dpr,
      vy: (-Math.random() * 18 - 6) * dpr,
      size: (Math.random() * 6 + 5) * dpr,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      color: colors[Math.floor(Math.random() * colors.length)],
      round: Math.random() < 0.3
    }))

    let frame
    const t0 = performance.now()
    const tick = (t) => {
      const life = (t - t0) / 2600
      ctx.clearRect(0, 0, W, H)
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, life - 0.6) / 0.4)
      for (const b of bits) {
        b.vy += 0.45 * dpr
        b.vx *= 0.99
        b.x += b.vx
        b.y += b.vy
        b.rot += b.vr
        ctx.save()
        ctx.translate(b.x, b.y)
        ctx.rotate(b.rot)
        ctx.fillStyle = b.color
        if (b.round) {
          ctx.beginPath()
          ctx.arc(0, 0, b.size / 2, 0, Math.PI * 2)
          ctx.fill()
        } else ctx.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2)
        ctx.restore()
      }
      if (life < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  return <canvas ref={ref} className={styles.confetti} aria-hidden="true" />
}
