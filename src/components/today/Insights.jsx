import { useMemo, useState } from 'react'
import { thisWeekLine, patternCard, checkinPreview } from '../../lib/insights'
import { nextCheckin, normalizePlan, ON_TRACK_KG } from '../../lib/plan'
import { todayKey, shortLabel } from '../../lib/dates'
import styles from './Insights.module.css'
import { Wine, Drop, Salt, Scale, Compass, Close } from '../Icons'

const PATTERN_ICONS = { alcohol: Wine, period: Drop, salty: Salt, spike: Scale }

// Ember putting what it sees into one line, one card, one nudge. Facts, no advice.

const seenKey = (k) => `ember-seen-${k}`
const wasSeen = (k) => {
  try {
    return localStorage.getItem(seenKey(k)) === '1'
  } catch {
    return false
  }
}
const markSeen = (k) => {
  try {
    localStorage.setItem(seenKey(k), '1')
  } catch {
    /* ignore */
  }
}

// ---------- "This week" line, under the date ----------
export function ThisWeekLine({ data }) {
  const parts = useMemo(() => thisWeekLine(data), [data])
  if (!parts) return null
  return (
    <p className={styles.weekLine}>
      {parts.map((p, i) => (
        <span key={i}>
          {i > 0 && <i aria-hidden="true"> · </i>}
          {p}
        </span>
      ))}
    </p>
  )
}

// ---------- One pattern card, when something is worth knowing today ----------
export function PatternCard({ data }) {
  const today = todayKey()
  const card = useMemo(() => patternCard(data, today), [data, today])
  const [hidden, setHidden] = useState(() => (card ? wasSeen(`pattern-${today}-${card.id}`) : true))
  if (!card || hidden) return null
  return (
    <section className={styles.pattern} aria-label="Something Ember noticed">
      <span className={styles.patternEmoji} aria-hidden="true">
        {(() => {
          const Icon = PATTERN_ICONS[card.id] ?? Scale
          return <Icon size={20} />
        })()}
      </span>
      <div className={styles.patternText}>
        <strong>{card.title}</strong>
        <p>{card.body}</p>
      </div>
      <button
        className={styles.dismiss}
        aria-label="Hide for today"
        onClick={() => {
          markSeen(`pattern-${today}-${card.id}`)
          setHidden(true)
        }}
      >
        <Close size={15} />
      </button>
    </section>
  )
}

// ---------- Plan check-in nudge, every 4 weeks ----------
export function CheckinNudge({ data, onOpen }) {
  const today = todayKey()
  const due = nextCheckin(data.settings.plan)
  const k = `checkin-${due}`
  const [hidden, setHidden] = useState(() => wasSeen(k))
  const planOff = normalizePlan(data.settings.plan).hidden
  const prev = useMemo(
    () => (today >= due && !hidden && !planOff ? checkinPreview(data, today) : null),
    [data, today, due, hidden, planOff]
  )
  if (!prev) return null

  const gapText =
    prev.gap == null
      ? 'No recent weigh-ins to compare.'
      : Math.abs(prev.gap) <= ON_TRACK_KG
        ? 'You are on track with the plan line.'
        : prev.gap < 0
          ? `You are ${(-prev.gap).toFixed(1)} kg ahead of the plan line.`
          : `You are ${prev.gap.toFixed(1)} kg behind the plan line.`

  return (
    <section className={styles.checkin} aria-label="Plan check-in">
      <div className={styles.checkinTop}>
        <strong className={styles.checkinTitle}><Compass size={18} /> Plan check-in</strong>
        <span>{prev.weeksIn} weeks since {prev.sinceLabel}</span>
      </div>
      <p>
        {gapText}
        {prev.atPaceDate && prev.planDate && prev.atPaceDate !== prev.planDate
          ? ` At your real pace you'd reach ${prev.plan.goalWeight} kg around ${shortLabel(prev.atPaceDate)}; the plan says ${shortLabel(prev.planDate)}.`
          : ''}{' '}
        You can keep the plan as it is, or redraw it from your real pace so the line stays honest.
      </p>
      <div className={styles.checkinBtns}>
        <button className={styles.primary} onClick={onOpen}>
          Have a look
        </button>
        <button
          className={styles.quiet}
          onClick={() => {
            markSeen(k)
            setHidden(true)
          }}
        >
          Keep as is
        </button>
      </div>
    </section>
  )
}

export { markSeen as markCheckinSeen }
