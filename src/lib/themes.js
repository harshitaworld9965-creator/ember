// Themes unlock by total days logged (not streak), so a broken streak never takes one away.
export const THEMES = [
  { key: 'sunrise', name: 'Sunrise', unlockAt: 0, swatch: ['#fff1e6', '#f97316', '#9333ea'] },
  { key: 'midnight', name: 'Midnight', unlockAt: 0, swatch: ['#141a33', '#fb923c', '#a78bfa'] },
  { key: 'candy', name: 'Candy', unlockAt: 7, swatch: ['#fff0f6', '#ec4899', '#14b8a6'] },
  { key: 'matcha', name: 'Matcha', unlockAt: 30, swatch: ['#f1f5e9', '#65a30d', '#c2410c'] }
]

export function isUnlocked(theme, loggedDays) {
  return loggedDays >= theme.unlockAt
}
