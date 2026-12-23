import styles from './TabBar.module.css'

const icons = {
  today: (
    <path d="M4 11.5 12 5l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-5h-6v5H5.5A1.5 1.5 0 0 1 4 19v-7.5Z" />
  ),
  trends: <path d="M5 20V13M12 20V8M19 20V4" />,
  // a little sprout for Care
  care: (
    <>
      <path d="M12 21v-8" />
      <path d="M12 13c0-3.6-2.6-6-6.5-6 0 3.8 2.7 6 6.5 6Z" />
      <path d="M12 11c0-3.2 2.4-5.5 6.5-5.5 0 3.6-2.6 5.5-6.5 5.5Z" />
    </>
  ),
  proud: (
    <path d="M12 20s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10Z" />
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" />
    </>
  )
}

const TABS = [
  { key: 'today', label: 'Today' },
  { key: 'trends', label: 'Trends' },
  { key: 'care', label: 'Care' },
  { key: 'proud', label: 'Proud' },
  { key: 'settings', label: 'Settings' }
]

export default function TabBar({ tab, onChange }) {
  return (
    <nav className={styles.bar}>
      {TABS.map((t) => (
        <button
          key={t.key}
          className={`${styles.tab} ${tab === t.key ? styles.active : ''}`}
          onClick={() => onChange(t.key)}
          aria-current={tab === t.key ? 'page' : undefined}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {icons[t.key]}
          </svg>
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  )
}
