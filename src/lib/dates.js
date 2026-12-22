// All "days" in the app use the phone's LOCAL date (India time), never UTC.
// new Date().toISOString() would give yesterday's date between 00:00 and 05:30 IST.

export function dateKey(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function todayKey() {
  return dateKey(new Date())
}

export function parseKey(key) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(key, n) {
  const d = parseKey(key)
  d.setDate(d.getDate() + n)
  return dateKey(d)
}

// List of date keys from (today - count + 1) to today, oldest first
export function lastNDays(count, endKey = todayKey()) {
  const out = []
  for (let i = count - 1; i >= 0; i--) out.push(addDays(endKey, -i))
  return out
}

export function formatHeaderDate(key) {
  return parseKey(key)
    .toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
    .toUpperCase()
}

// "21 Mar". Dates far from today get their year too ("15 May 2028"), so a far-off goal
// date can't be mistaken for this year's.
export function shortLabel(key) {
  const d = parseKey(key)
  const far = Math.abs(d - new Date()) > 200 * 864e5
  return d.toLocaleDateString('en-IN', far ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' })
}

export function weekdayLetter(key) {
  return parseKey(key).toLocaleDateString('en-IN', { weekday: 'narrow' })
}

// "today" / "yesterday" / "on 8 Dec" — for sentences like "Alcohol-free today?"
export function relativeDay(key) {
  const t = todayKey()
  if (key === t) return 'today'
  if (key === addDays(t, -1)) return 'yesterday'
  return 'on ' + shortLabel(key)
}

// Big heading: TODAY / YESTERDAY / WED, 3 DEC
export function dayTitle(key) {
  const t = todayKey()
  if (key === t) return 'Today'
  if (key === addDays(t, -1)) return 'Yesterday'
  return parseKey(key).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
}
