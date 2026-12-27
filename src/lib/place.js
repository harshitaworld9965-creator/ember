// Remembers where you were (tab, Deeper look, scroll), so a refresh or a quick reopen
// brings you back to the same spot instead of Today. Kept for 30 minutes.
const KEY = 'ember-place'
const TTL = 30 * 60 * 1000

function read() {
  try {
    const p = JSON.parse(localStorage.getItem(KEY))
    if (p && Date.now() - p.at < TTL) return p
  } catch {
    /* storage unavailable */
  }
  return {}
}

export function savePlace(patch) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), ...patch, at: Date.now() }))
  } catch {
    /* storage unavailable */
  }
}

// Where you were when the app opened. Each value is handed out once, so switching tabs later
// doesn't jump you back.
const start = read()
export function takeStart(key) {
  const v = start[key]
  delete start[key]
  return v
}
