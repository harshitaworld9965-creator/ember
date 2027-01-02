import styles from './Today.module.css'
import { shortLabel } from '../../lib/dates'

// "This week: 4,850 / 7,000 kcal" — one big day becomes part of the week, not a failed day
export default function WeekBudget({ week, cap, budget: given, bare = false }) {
  const budget = given ?? cap * 7
  const frac = Math.min(1, week.total / budget)
  const left = budget - week.total
  const over = left < 0

  return (
    <section className={bare ? styles.weekBare : `${styles.card} ${styles.weekBudget}`}>
      <div className={styles.weekTop}>
        <p className={styles.small}>
          This week · {shortLabel(week.start)} – {shortLabel(week.end)}
        </p>
        <p className={styles.weekNums}>
          <strong>{week.total.toLocaleString('en-IN')}</strong> / {budget.toLocaleString('en-IN')} kcal
        </p>
      </div>
      <div className={styles.bar}>
        <div className={`${styles.barFill} ${styles.weekFill} ${over ? styles.weekOver : ''}`} style={{ width: `${frac * 100}%` }} />
      </div>
      <p className={styles.weekNote}>
        {over
          ? `${Math.abs(left).toLocaleString('en-IN')} over for the week · next week is a fresh start`
          : week.daysLeft > 0
            ? `${left.toLocaleString('en-IN')} kcal left over ${week.daysLeft} more day${week.daysLeft === 1 ? '' : 's'} (≈${Math.round(left / (week.daysLeft + 1)).toLocaleString('en-IN')}/day incl. today)`
            : `${left.toLocaleString('en-IN')} kcal left today, last day of the week`}
      </p>
    </section>
  )
}
