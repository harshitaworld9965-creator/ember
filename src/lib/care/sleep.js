// Sleep maths, the same rules as Lumi & Mimi:
// a chunk counts for the day you woke up, overlaps are never counted twice,
// and "no sleep" days count as 0 while forgotten (blank) days are left out.
import { dateKey, parseKey } from '../dates'

export const dayOf = (iso) => dateKey(new Date(iso))

export function sleepForDay(sleep, key) {
  return sleep.filter((s) => dayOf(s.end) === key)
}

export function totalHours(chunks) {
  const spans = chunks
    .map((s) => [new Date(s.start).getTime(), new Date(s.end).getTime()])
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0])
  let total = 0
  let cs = null
  let ce = null
  for (const [a, b] of spans) {
    if (ce === null || a > ce) {
      if (ce !== null) total += ce - cs
      cs = a
      ce = b
    } else ce = Math.max(ce, b)
  }
  if (ce !== null) total += ce - cs
  return total / 36e5
}

export function overlapsAny(chunks, start, end) {
  const a = new Date(start).getTime()
  const b = new Date(end).getTime()
  return chunks.some((c) => a < new Date(c.end).getTime() && b > new Date(c.start).getTime())
}

export const hoursBetween = (a, b) => (new Date(b) - new Date(a)) / 36e5

export function formatDuration(h) {
  const mins = Math.round(h * 60)
  const hh = Math.floor(mins / 60)
  const mm = mins % 60
  if (hh === 0) return `${mm} min`
  return mm ? `${hh} h ${mm} min` : `${hh} h`
}

export const timeLabel = (iso) =>
  new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })

export function sleepHoursOrNull(sleep, days, key) {
  const h = totalHours(sleepForDay(sleep, key))
  if (h > 0) return h
  return days?.[key]?.no_sleep ? 0 : null
}

export function atTime(key, hhmm) {
  const d = parseKey(key)
  const [h, m] = (hhmm || '00:00').split(':').map(Number)
  d.setHours(h, m, 0, 0)
  return d
}
