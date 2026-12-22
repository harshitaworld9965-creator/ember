import { useState } from 'react'
import { useCountUp, useMounted } from '../../hooks/useCountUp'
import { Flame, Pencil } from '../Icons'
import { StepsSheet } from './StepsRow'
import WeekBudget from './WeekBudget'
import styles from './Today.module.css'

const C = 110 // centre of the 220×220 SVG

function arcProps(r, fraction) {
  const circ = 2 * Math.PI * r
  const f = Math.max(0, Math.min(1, fraction))
  return { strokeDasharray: circ, strokeDashoffset: circ * (1 - f) }
}

// Position of the little icon bubble at the end of a ring
function endPoint(r, fraction) {
  const f = Math.max(0, Math.min(1, fraction))
  const angle = (f * 360 - 90) * (Math.PI / 180)
  return { x: C + r * Math.cos(angle), y: C + r * Math.sin(angle) }
}

// gentle = rough-day mode: going over the cap shows no red, just the number
export default function RingHero({ kcal, cap, steps, stepGoal, gentle, week, onSaveSteps }) {
  const [stepsOpen, setStepsOpen] = useState(false)
  const over = kcal > cap && !gentle
  const overBy = kcal - cap
  // motion: rings fill from empty on first show, numbers count up
  const mounted = useMounted()
  const kcalShown = useCountUp(kcal)
  const stepsShown = useCountUp(steps)
  const calFrac = mounted && cap > 0 ? kcal / cap : 0
  const stepFrac = mounted && stepGoal > 0 ? steps / stepGoal : 0
  const outer = endPoint(92, calFrac)
  const inner = endPoint(58, stepFrac)

  return (
    <section className={`${styles.card} ${styles.hero}`}>
      <div className={styles.ringWrap}>
        <svg viewBox="0 0 220 220" className={styles.ring} aria-hidden="true">
          {/* tracks */}
          <circle cx={C} cy={C} r="92" className={styles.track} strokeWidth="18" />
          <circle cx={C} cy={C} r="58" className={styles.track} strokeWidth="16" />
          {/* calories */}
          <circle
            cx={C}
            cy={C}
            r="92"
            strokeWidth="18"
            className={`${styles.arc} ${over ? styles.arcOver : styles.arcCal}`}
            transform={`rotate(-90 ${C} ${C})`}
            {...arcProps(92, calFrac)}
          />
          {/* steps */}
          <circle
            cx={C}
            cy={C}
            r="58"
            strokeWidth="16"
            className={`${styles.arc} ${styles.arcSteps}`}
            transform={`rotate(-90 ${C} ${C})`}
            {...arcProps(58, stepFrac)}
          />
          {/* end bubbles */}
          <g className={styles.bubble} style={{ transform: `translate(${outer.x}px, ${outer.y}px)` }}>
            <circle r="15" className={over ? styles.bubbleOver : styles.bubbleCal} />
            <Flame size={16} x={-8} y={-8} className={over ? styles.bubbleIconOver : styles.bubbleIconCal} />
          </g>
          <g className={styles.bubble} style={{ transform: `translate(${inner.x}px, ${inner.y}px)` }}>
            <circle r="14" className={styles.bubbleSteps} />
            <circle r="4" className={styles.bubbleDot} />
          </g>
        </svg>
      </div>

      <div className={styles.heroStats}>
        <div className={styles.stat}>
          <span className={`${styles.statDot} ${over ? styles.statDotOver : styles.statDotCal}`} aria-hidden="true" />
          <div>
            <p className={styles.statLabel}>Calories</p>
            <p className={styles.statValue}>
              <strong className={over ? styles.overText : ''}>{kcalShown}</strong>
              <span>/ {cap} kcal</span>
            </p>
            {over && <p className={styles.overBadge}>+{overBy} over</p>}
            {gentle && overBy > 0 && <p className={styles.gentleBadge}>+{overBy} · that's okay today</p>}
          </div>
        </div>
        <div className={styles.stat}>
          <span className={`${styles.statDot} ${styles.statDotSteps}`} aria-hidden="true" />
          <div>
            <p className={styles.statLabel}>
              Steps
              {onSaveSteps && (
                <button className={styles.stepsEdit} onClick={() => setStepsOpen(true)} aria-label="Edit steps">
                  <Pencil size={14} />
                </button>
              )}
            </p>
            <p className={styles.statValue}>
              <strong>{stepsShown.toLocaleString('en-IN')}</strong>
              <span>/ {stepGoal.toLocaleString('en-IN')}</span>
            </p>
            {steps >= stepGoal && stepGoal > 0 && <p className={styles.goalHitSmall}>Goal hit</p>}
          </div>
        </div>
      </div>

      {week && <WeekBudget week={week} cap={cap} bare />}

      {stepsOpen && (
        <StepsSheet
          initial={steps}
          onClose={() => setStepsOpen(false)}
          onSave={(v) => {
            onSaveSteps(v)
            setStepsOpen(false)
          }}
        />
      )}
    </section>
  )
}
