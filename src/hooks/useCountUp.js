import { useEffect, useRef, useState } from 'react'

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Counts a number up (or down) to `value` with an ease-out, under half a second.
// First time: starts from `from` (e.g. 0 for calories, a little above for weight).
// After that: animates from the previous value, so 350 → 700 counts when you add food.
export function useCountUp(value, { from = 0, duration = 450, decimals = 0 } = {}) {
  const [shown, setShown] = useState(() => (value == null || reduced() ? value : from))
  const prev = useRef(value == null || reduced() ? value : from)

  useEffect(() => {
    if (value == null) {
      setShown(value)
      prev.current = value
      return
    }
    const start = prev.current ?? value
    if (reduced() || start === value) {
      setShown(value)
      prev.current = value
      return
    }
    let raf
    const t0 = performance.now()
    const step = (t) => {
      const p = Math.min(1, (t - t0) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      const v = start + (value - start) * eased
      setShown(Number(v.toFixed(decimals)))
      if (p < 1) raf = requestAnimationFrame(step)
      else prev.current = value
    }
    raf = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(raf)
      prev.current = value
    }
  }, [value, duration, decimals])

  return shown
}

// true one frame after mount — lets CSS transitions run from their "empty" state
export function useMounted() {
  const [m, setM] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setM(true)))
    return () => cancelAnimationFrame(id)
  }, [])
  return m
}
