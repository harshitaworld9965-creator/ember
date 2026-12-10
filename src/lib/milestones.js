import { todayKey } from './dates'
import {
  alcoholByDay,
  alcoholStreak,
  alcoholStreakStart,
  loggingStreakInfo,
  loggedDaySet,
  gymByDay,
  gymDaysThisWeek,
  weekStart
} from './stats'
import { THEMES } from './themes'

const ALC = [3, 7, 14, 21, 30, 50, 60, 90, 100, 150, 200, 365]
const LOG = [7, 14, 30, 60, 100, 200, 365]

const alcText = {
  3: 'The first few days are the hardest. You did them.',
  7: 'A whole week. That is real.',
  14: 'Two weeks. This is becoming who you are.',
  30: 'A month alcohol-free. Huge.',
  100: 'One hundred days. Wow.'
}

// Every milestone you have currently reached. Each has a stable `id`,
// so it is celebrated once (a new streak gets new ids, so it celebrates again).
export function reachedMilestones(data) {
  const out = []
  const aMap = alcoholByDay(data.alcohol)
  const aStreak = alcoholStreak(aMap)
  const aStart = alcoholStreakStart(aMap)
  for (const m of ALC) {
    if (aStreak >= m) {
      out.push({
        id: `alc-${aStart}-${m}`,
        rank: m,
        emoji: '💧',
        title: `${m} days alcohol-free!`,
        text: alcText[m] ?? 'Every single day counts. Keep going.'
      })
    }
  }

  const { streak, start } = loggingStreakInfo(data.foodLogs)
  for (const m of LOG) {
    if (streak >= m) {
      out.push({
        id: `log-${start}-${m}`,
        rank: m,
        emoji: '🔥',
        title: `${m}-day logging streak!`,
        text: 'Showing up is the whole trick.'
      })
    }
  }

  const loggedDays = loggedDaySet(data.foodLogs).size
  for (const t of THEMES) {
    if (t.unlockAt > 0 && loggedDays >= t.unlockAt) {
      out.push({
        id: `theme-${t.key}`,
        rank: t.unlockAt,
        emoji: '🎨',
        title: `New theme unlocked: ${t.name}`,
        text: `You've logged ${t.unlockAt} days. Want to try it?`,
        theme: t.key
      })
    }
  }

  const goal = data.settings.gym_goal ?? 4
  const gymWeek = gymDaysThisWeek(gymByDay(data.gym))
  if (gymWeek >= goal) {
    out.push({
      id: `gym-${weekStart(todayKey())}`,
      rank: goal,
      emoji: '🏋️',
      title: 'Weekly gym goal hit!',
      text: `${gymWeek} of ${goal} sessions this week. Strong.`
    })
  }

  return out
}

// ---- remembering what was already celebrated (per device) ----
const KEY = 'ember-celebrated'
const INIT = 'ember-celebrated-init'

function read() {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) || '[]'))
  } catch {
    return new Set()
  }
}

export function markSeen(ids) {
  try {
    const s = read()
    ids.forEach((id) => s.add(id))
    localStorage.setItem(KEY, JSON.stringify([...s]))
  } catch {
    /* storage unavailable — worst case a celebration shows again */
  }
}

// Returns the celebrations to show now, in order (empty list if none).
// One per kind (alcohol / logging / theme / gym): if several of a kind are new at once
// (e.g. 3 and 7 days after filling in past days), only the biggest is shown.
// On a device's first run, everything already reached is marked seen quietly,
// so you aren't hit with a pile of old celebrations.
export function pendingCelebrations(data) {
  const reached = reachedMilestones(data)
  let firstRun = false
  try {
    firstRun = !localStorage.getItem(INIT)
    if (firstRun) localStorage.setItem(INIT, '1')
  } catch {
    return []
  }
  if (firstRun) {
    markSeen(reached.map((m) => m.id))
    return []
  }
  const seen = read()
  const fresh = reached.filter((m) => !seen.has(m.id))
  const byKind = {}
  for (const m of fresh) {
    const kind = m.id.startsWith('theme-') ? m.id : m.id.split('-')[0]
    ;(byKind[kind] ??= []).push(m)
  }
  return Object.values(byKind).map((list) => {
    list.sort((a, b) => b.rank - a.rank)
    return { ...list[0], ids: list.map((m) => m.id) }
  })
}
