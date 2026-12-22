import { useEffect, useMemo, useState } from 'react'
import { buildRecap, markRecapSeen, recapWeekStart } from '../../lib/recap'
import { sundayNote } from '../../lib/insights'
import { addDays, shortLabel, todayKey } from '../../lib/dates'
import { weekStart } from '../../lib/stats'
import styles from './Recap.module.css'
import runner from '../../assets/illustrations/runner.webp'
import daal from '../../assets/illustrations/daal.webp'
import dumbbell from '../../assets/illustrations/dumbbell.webp'
import scale from '../../assets/illustrations/scale.webp'
import water from '../../assets/illustrations/water.webp'
import chai from '../../assets/illustrations/chai.webp'

const n = (v, d = 0) => v.toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d })

// Full-screen "story" of your week. Tap right side = next, left side = back.
export default function Recap({ data, onClose }) {
  const [start, setStart] = useState(recapWeekStart())
  const r = useMemo(() => buildRecap(data, start), [data, start])
  const note = useMemo(() => sundayNote(data, start), [data, start])
  const [i, setI] = useState(0)

  useEffect(() => {
    markRecapSeen()
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setI((x) => Math.min(x + 1, slides.length - 1))
      if (e.key === 'ArrowLeft') setI((x) => Math.max(x - 1, 0))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const canGoNewer = addDays(start, 7) <= weekStart(todayKey())
  const slides = [
    {
      tone: 'sun',
      img: runner,
      kicker: 'Your week',
      big: r.label,
      lines: [`${r.loggedDays} of ${r.dayCount} days logged`, 'Tap to flip through →'],
      extra: (
        <div className={styles.weekPick} onClick={(e) => e.stopPropagation()}>
          <button onClick={() => (setStart(addDays(start, -7)), setI(0))}>‹ Earlier week</button>
          {canGoNewer && <button onClick={() => (setStart(addDays(start, 7)), setI(0))}>Later week ›</button>}
        </div>
      )
    },
    {
      tone: 'butter',
      img: daal,
      kicker: 'Food',
      big: r.loggedDays ? `${r.within}/${r.loggedDays}` : '—',
      unit: 'days within your cap',
      lines: [r.avgKcal != null ? `Average ${n(r.avgKcal)} kcal a day (cap ${n(r.cap)})` : 'No food logged this week']
    },
    {
      tone: 'lilac',
      img: runner,
      kicker: 'Steps',
      big: n(r.stepTotal),
      unit: 'steps this week',
      lines: [
        `Goal hit on ${r.stepGoalDays} day${r.stepGoalDays === 1 ? '' : 's'}`,
        r.bestStepDay ? `Best day: ${shortLabel(r.bestStepDay.day)} · ${n(r.bestStepDay.steps)}` : ''
      ]
    },
    {
      tone: 'grape',
      img: dumbbell,
      kicker: 'Gym',
      big: `${r.gymDays}/${r.gymGoal}`,
      unit: 'gym days vs your goal',
      lines: [
        r.gymSessions ? `${r.gymSessions} session${r.gymSessions === 1 ? '' : 's'}` : 'No sessions logged',
        r.gymBurn ? `≈${n(r.gymBurn)} kcal burned` : ''
      ]
    },
    {
      tone: 'sky',
      img: scale,
      kicker: 'Weight',
      big: r.weightNow != null ? `${n(r.weightNow, 1)} kg` : '—',
      unit: '7-day average',
      lines: [
        r.weightChange != null
          ? `${r.weightChange > 0 ? '+' : ''}${n(r.weightChange, 2)} kg vs the week before`
          : 'Not enough weigh-ins to compare yet',
        `${r.weighIns} weigh-in day${r.weighIns === 1 ? '' : 's'}`
      ]
    },
    {
      tone: 'water',
      img: water,
      kicker: 'Alcohol-free',
      big: `${r.alcFree}/${r.dayCount}`,
      unit: 'days alcohol-free',
      lines: [r.alcStreak ? `Current streak: ${r.alcStreak} day${r.alcStreak === 1 ? '' : 's'}` : 'New week, fresh start']
    },
    {
      tone: 'lilac',
      img: chai,
      kicker: 'Ember’s note',
      small: true,
      big: note.headline,
      lines: [note.different, note.suggestion]
    },
    {
      tone: 'sun',
      img: runner,
      kicker: 'That was your week',
      big: '🧡',
      lines: ['One week at a time.', 'See you next Sunday.'],
      done: true
    }
  ]
  const s = slides[Math.min(i, slides.length - 1)]

  function tap(e) {
    const x = e.clientX / window.innerWidth
    if (x < 0.3) setI((v) => Math.max(0, v - 1))
    else if (s.done) onClose()
    else setI((v) => Math.min(slides.length - 1, v + 1))
  }

  return (
    <div className={`${styles.story} ${styles['tone_' + s.tone]}`} onClick={tap} role="dialog" aria-modal="true" aria-label="Weekly recap">
      <div className={styles.bars}>
        {slides.map((_, k) => (
          <span key={k} className={k <= i ? styles.barOn : ''} />
        ))}
      </div>
      <button
        className={styles.close}
        onClick={(e) => {
          e.stopPropagation()
          onClose()
        }}
        aria-label="Close recap"
      >
        ✕
      </button>

      <div className={styles.slide} key={start + i}>
        <img src={s.img} alt="" className={`${styles.art} ${s.small ? styles.artSmall : ''}`} />
        <p className={styles.kicker}>{s.kicker}</p>
        <p className={s.small ? styles.noteHead : styles.big}>{s.big}</p>
        {s.unit && <p className={styles.unit}>{s.unit}</p>}
        {s.lines.filter(Boolean).map((l) => (
          <p key={l} className={styles.line}>
            {l}
          </p>
        ))}
        {s.extra}
        {s.done && (
          <button
            className={styles.doneBtn}
            onClick={(e) => {
              e.stopPropagation()
              onClose()
            }}
          >
            Done
          </button>
        )}
      </div>
    </div>
  )
}
