// Same levels, moods and defaults as Lumi & Mimi.
export const LEVELS = {
  1: { name: 'Essentials', hint: 'Enough for hard days' },
  2: { name: 'A little extra care', hint: 'For medium-energy days' },
  3: { name: 'Extra capacity', hint: 'Optional on high-energy days' }
}
export const ENERGY = ['low', 'medium', 'high']
export const ENERGY_LEVELS = { low: 1, medium: 2, high: 3 }
export const MOODS = [
  { value: 1, label: 'Low' },
  { value: 2, label: 'Meh' },
  { value: 3, label: 'Okay' },
  { value: 4, label: 'Good' },
  { value: 5, label: 'Great' }
]
export const CHEERS = ['Lovely!', 'You did it!', 'That counts!', 'Proud of you', 'One kind thing for you', 'Look at you go']
export const MILESTONE_STEPS = [1, 5, 10, 25, 50, 100, 250, 500, 1000]

// Only used if your list is empty (first time on a fresh account)
export const DEFAULT_ITEMS = [
  { name: 'Brush teeth', emoji: '🪥', level: 1 },
  { name: 'Wash face', emoji: '🧼', level: 1 },
  { name: 'Medication', emoji: '💊', level: 1 },
  { name: 'Water', emoji: '💧', level: 1 },
  { name: 'Comb hair', emoji: '💇‍♀️', level: 1 },
  { name: 'Shower', emoji: '🚿', level: 1 },
  { name: 'Gym', emoji: '🏋️‍♀️', level: 1 },
  { name: 'Morning skincare', emoji: '🧴', level: 2 },
  { name: 'Evening skincare', emoji: '🌙', level: 2 },
  { name: 'Fresh clothes', emoji: '👕', level: 2 },
  { name: 'Make the bed', emoji: '🛏️', level: 2 },
  { name: 'Tidy room (5 min)', emoji: '🧹', level: 2 },
  { name: 'Brush teeth before bed', emoji: '🪥', level: 2 },
  { name: '10–15 min room reset', emoji: '✨', level: 3 },
  { name: 'One weekly chore', emoji: '🧺', level: 3 },
  { name: 'Laundry', emoji: '🫧', level: 3 },
  { name: 'Bedsheets', emoji: '🛌', level: 3 },
  { name: 'Declutter a surface', emoji: '📦', level: 3 },
  { name: 'Extra grooming', emoji: '💅', level: 3 },
  { name: 'Second gym session', emoji: '💪', level: 3 }
]

// Care items that Ember already knows from Today's check-ins.
// They show as done here when Today has them, so nothing is logged twice.
// Matching is loose, so "Go to gym", "Gym 💪" or "Walk 3k steps" all link up.
export function linkedKind(name) {
  const n = name.trim().toLowerCase()
  if (/second gym|2nd gym|gym twice/.test(n)) return 'gym2'
  if (/\bgym\b|workout|work out/.test(n)) return 'gym'
  if (/\bsteps?\b|\bwalk/.test(n)) return 'steps'
  if (/\bmeds?\b|medication|medicine|tablets?/.test(n)) return 'meds'
  if (/^water$|drink water|water goal/.test(n)) return 'water'
  return null
}
