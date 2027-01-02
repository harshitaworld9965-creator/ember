import { useState } from 'react'
import { useCountUp, useMounted } from '../../hooks/useCountUp'
import { Flame, Pencil, ChevronRight } from '../Icons'
import Modal from '../Modal'
import { KCAL_PER_STEP } from '../../lib/burn'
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
export default function RingHero({ kcal, cap, weekBudget, steps, stepGoal, gentle, week, onSaveSteps, burn }) {
  const [stepsOpen, setStepsOpen] = useState(false)
  const [burnOpen, setBurnOpen] = useState(false)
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
            {steps > 0 && (
              <p className={styles.stepsKcal}>
                ≈{Math.round(steps * KCAL_PER_STEP).toLocaleString('en-IN')} kcal
                {steps >= stepGoal && stepGoal > 0 && <span className={styles.goalHitInline}> · Goal hit</span>}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Burned today: separate from food, tap for gym 1 / gym 2 / steps */}
      {burn && burn.total > 0 && (
        <button className={styles.burnRow} onClick={() => setBurnOpen(true)}>
          <span className={styles.burnLabel}>
            <Flame size={15} /> Burned today
          </span>
          <span className={styles.burnParts}>
            {burn.sessions.length > 0 && <span>gym {burn.gymKcal || '—'}</span>}
            {burn.stepsKcal > 0 && <span>steps {burn.stepsKcal}</span>}
          </span>
          <strong>≈{burn.total.toLocaleString('en-IN')}</strong>
          <ChevronRight size={15} />
        </button>
      )}

      {week && <WeekBudget week={week} cap={cap} budget={weekBudget} bare />}

      {burnOpen && burn && (
        <Modal title="Burned today" onClose={() => setBurnOpen(false)}>
          <ul className={styles.burnList}>
            {burn.sessions.map((g) => (
              <li key={g.id}>
                <span>
                  Gym session {g.n}
                  <small>{new Date(g.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</small>
                </span>
                <strong>{g.kcal != null ? `≈${g.kcal}` : 'not entered'}</strong>
              </li>
            ))}
            {burn.countSteps && (
              <li>
                <span>
                  Steps
                  <small>{burn.steps.toLocaleString('en-IN')} steps</small>
                </span>
                <strong>≈{burn.stepsKcal}</strong>
              </li>
            )}
            <li className={styles.burnTotal}>
              <span>Together</span>
              <strong>≈{burn.total.toLocaleString('en-IN')} kcal</strong>
            </li>
          </ul>
          <p className={styles.burnNote}>
            This is kept separate from what you eat: the ring only counts food.{' '}
            {burn.countSteps
              ? `Steps are an estimate (about ${Math.round(KCAL_PER_STEP * 1000)} kcal per 1,000 steps). `
              : "Steps aren't added here, so cross-trainer movement your watch counts as steps isn't counted twice. "}
            For gym, your watch's number is the best one to type in.
          </p>
        </Modal>
      )}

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
