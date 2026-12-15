// Things I'm Proud Of — shared helpers (used by the Proud page and the Today page)

// The first prompt is the main one; the rest are optional, shown with "Another prompt".
export const PROUD_PROMPTS = [
  'What is something I am proud of myself for today?',
  'Something I did even though it was hard',
  'A way I was kind to myself',
  'A boundary I kept',
  'Something I survived',
  'A moment I didn’t give up',
  'Something I handled better than I used to',
  'A small thing I did for future me'
]
export const PROUD_PROMPT = PROUD_PROMPTS[0]

export const timeOf = (iso) =>
  new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })

export const fullDate = (iso) =>
  new Date(iso).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

// Random entry for encouragement. Entries you "keep close" come up more often
// (about 6 times in 10), but every entry can still appear.
export function pickProud(entries, exceptId = null) {
  if (!entries.length) return null
  const pool = entries.length > 1 ? entries.filter((e) => e.id !== exceptId) : entries
  const kept = pool.filter((e) => e.kept)
  const from = kept.length && kept.length < pool.length && Math.random() < 0.6 ? kept : pool
  return from[Math.floor(Math.random() * from.length)]
}
