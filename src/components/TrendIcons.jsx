// Small stroke icons for the Trends card headers (no icon library needed).
const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  width: 16,
  height: 16,
  'aria-hidden': true
}

export const ScaleIcon = () => (
  <svg {...base}>
    <rect x="4" y="4" width="16" height="16" rx="4" />
    <path d="M8.5 10a5 5 0 0 1 7 0" />
    <path d="M12 12.5l1.5-2.5" />
  </svg>
)

export const FlameIcon = () => (
  <svg {...base}>
    <path d="M12 3c.6 3 4.5 5 4.5 9.5a4.5 4.5 0 0 1-9 0c0-2.2 1.1-3.6 2.2-4.5 0 1.6.8 2.7 1.8 3C11 8.5 11 5.6 12 3z" />
  </svg>
)

export const StepsIcon = () => (
  <svg {...base}>
    <path d="M8 4c1.7 0 2.5 2 2.5 4.5S9.5 13 8 13s-2.5-2-2.5-4.5S6.3 4 8 4z" />
    <path d="M5.8 16h4.4v1a2.2 2.2 0 0 1-4.4 0z" />
    <path d="M16 7c1.7 0 2.5 2 2.5 4.5S17.5 16 16 16s-2.5-2-2.5-4.5S14.3 7 16 7z" />
    <path d="M13.8 19h4.4v.5a2.2 2.2 0 0 1-4.4 0z" />
  </svg>
)

export const DumbbellIcon = () => (
  <svg {...base}>
    <path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11" />
  </svg>
)

export const DropIcon = () => (
  <svg {...base}>
    <path d="M12 3.5c3 3.6 6 6.9 6 10.2a6 6 0 0 1-12 0C6 10.4 9 7.1 12 3.5z" />
  </svg>
)
