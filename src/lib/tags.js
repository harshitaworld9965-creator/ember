// Day tags: quick reasons that explain weight jumps. Shown as markers on the weight chart.
export const TAGS = [
  { key: 'period', label: 'Period', emoji: '🩸' },
  { key: 'salty', label: 'Salty food', emoji: '🧂' },
  { key: 'sore', label: 'Sore from gym', emoji: '💪' },
  { key: 'low_mood', label: 'Low mood', emoji: '🌧' },
  { key: 'bad_sleep', label: 'Bad sleep', emoji: '😴' },
  { key: 'meds_changed', label: 'Meds changed', emoji: '💊' }
]

export const tagByKey = Object.fromEntries(TAGS.map((t) => [t.key, t]))
