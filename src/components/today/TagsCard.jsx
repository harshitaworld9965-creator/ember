import styles from './Today.module.css'
import { TAGS } from '../../lib/tags'

// Quick reasons for the day. They show as markers on the weight chart in Trends.
export default function TagsCard({ meta, onChange }) {
  const tags = meta?.tags ?? []
  const toggle = (key) => onChange({ tags: tags.includes(key) ? tags.filter((t) => t !== key) : [...tags, key] })

  return (
    <section className={styles.card}>
      <p className={styles.alcTitle}>Anything going on?</p>
      <p className={styles.small}>Tags explain weight jumps later. They show up on the Trends chart.</p>
      <div className={styles.tagRow}>
        {TAGS.map((t) => (
          <button
            key={t.key}
            className={`${styles.tag} ${tags.includes(t.key) ? styles.tagOn : ''}`}
            onClick={() => toggle(t.key)}
            aria-pressed={tags.includes(t.key)}
          >
            {t.emoji} {t.label}
          </button>
        ))}
      </div>
    </section>
  )
}
