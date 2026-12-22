import styles from './Today.module.css'
import { TAGS } from '../../lib/tags'
import { TAG_ICONS } from '../Icons'
import calm from './Checkins.module.css'

// Quick reasons for the day. They show as markers on the weight chart in Trends.
export default function TagsCard({ meta, onChange }) {
  const tags = meta?.tags ?? []
  const toggle = (key) => onChange({ tags: tags.includes(key) ? tags.filter((t) => t !== key) : [...tags, key] })

  return (
    <section className={styles.card}>
      <h2 className={calm.title} style={{ marginTop: 0 }}>Anything going on?</h2>
      <p className={styles.small}>Tags explain weight jumps later. They show up on the Trends chart.</p>
      <div className={styles.tagRow}>
        {TAGS.map((t) => (
          <button
            key={t.key}
            className={`${styles.tag} ${tags.includes(t.key) ? styles.tagOn : ''}`}
            onClick={() => toggle(t.key)}
            aria-pressed={tags.includes(t.key)}
          >
            {(() => {
              const Icon = TAG_ICONS[t.key]
              return Icon ? <Icon size={15} /> : null
            })()}
            {t.label}
          </button>
        ))}
      </div>
    </section>
  )
}
