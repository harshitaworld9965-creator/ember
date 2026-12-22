// Line icons for buttons, rows and tags. Same style as the tab bar:
// 24×24, 1.8 stroke, round caps, currentColor. Illustrations stay as artwork; these replace emoji.

function I({ children, size = 18, ...rest }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  )
}

export const CloudRain = (p) => (
  <I {...p}>
    <path d="M7 15a4 4 0 1 1 .8-7.9A5 5 0 0 1 17.5 9 3.5 3.5 0 0 1 17 16" />
    <path d="M9 18l-1 2M13 18l-1 2M17 18l-1 2" />
  </I>
)

export const HeartHand = (p) => (
  <I {...p}>
    <path d="M12 19s-6.5-3.8-6.5-8.6A3.6 3.6 0 0 1 12 8.3a3.6 3.6 0 0 1 6.5 2.1c0 4.8-6.5 8.6-6.5 8.6Z" />
  </I>
)

export const ArrowUpRight = (p) => (
  <I {...p}>
    <path d="M8 16 16 8M9 8h7v7" />
  </I>
)

export const Flame = (p) => (
  <I {...p}>
    <path d="M12 21c-3.6 0-6-2.4-6-5.6 0-3.4 2.6-5 3.4-8.4.2-.8 1.2-1 1.6-.3 1 1.6 1.2 3 1 4.3 1-.6 1.8-1.7 2-3 .1-.6.9-.8 1.2-.3C16.6 9.6 18 12 18 15.4 18 18.6 15.6 21 12 21Z" />
  </I>
)

export const Drop = (p) => (
  <I {...p}>
    <path d="M12 3.5s6 6.4 6 10.8a6 6 0 0 1-12 0C6 9.9 12 3.5 12 3.5Z" />
  </I>
)

export const Pill = (p) => (
  <I {...p}>
    <rect x="3.5" y="8.5" width="17" height="7" rx="3.5" transform="rotate(-35 12 12)" />
    <path d="m9.6 8.6 4.8 6.8" />
  </I>
)

export const Dumbbell = (p) => (
  <I {...p}>
    <path d="M7 8v8M4.5 9.5v5M17 8v8M19.5 9.5v5M7 12h10" />
  </I>
)

// alcohol-free: a glass with a check
export const GlassCheck = (p) => (
  <I {...p}>
    <path d="M6 4h12l-1.4 14.2A2 2 0 0 1 14.6 20H9.4a2 2 0 0 1-2-1.8L6 4Z" />
    <path d="m9.5 11.5 2 2 3.5-3.5" />
  </I>
)

export const Wine = (p) => (
  <I {...p}>
    <path d="M8 3h8l-.4 5a3.6 3.6 0 0 1-7.2 0L8 3ZM12 11.6V20M9 20h6" />
  </I>
)

export const Scale = (p) => (
  <I {...p}>
    <rect x="3.5" y="4" width="17" height="16" rx="4" />
    <path d="M9 9.5a4 4 0 0 1 6 0M12 9.8l1.3-1.6" />
  </I>
)

export const Pencil = (p) => (
  <I {...p}>
    <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" />
  </I>
)

export const Plus = (p) => (
  <I {...p}>
    <path d="M12 5v14M5 12h14" />
  </I>
)

export const Minus = (p) => (
  <I {...p}>
    <path d="M5 12h14" />
  </I>
)

export const Check = (p) => (
  <I {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </I>
)

export const Undo = (p) => (
  <I {...p}>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </I>
)

export const Moon = (p) => (
  <I {...p}>
    <path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10Z" />
  </I>
)

export const Close = (p) => (
  <I {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </I>
)

export const ChevronLeft = (p) => (
  <I {...p}>
    <path d="m15 5-7 7 7 7" />
  </I>
)

export const ChevronRight = (p) => (
  <I {...p}>
    <path d="m9 5 7 7-7 7" />
  </I>
)

export const Sparkle = (p) => (
  <I {...p}>
    <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6.3 6.3l2.5 2.5M15.2 15.2l2.5 2.5M6.3 17.7l2.5-2.5M15.2 8.8l2.5-2.5" />
  </I>
)

export const Compass = (p) => (
  <I {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" />
  </I>
)

export const Calendar = (p) => (
  <I {...p}>
    <rect x="4" y="5" width="16" height="15" rx="3" />
    <path d="M4 10h16M9 3v4M15 3v4" />
  </I>
)

// ---- tag icons ----
export const Salt = (p) => (
  <I {...p}>
    <path d="M8.5 9h7l1 10.5a1.5 1.5 0 0 1-1.5 1.5H9a1.5 1.5 0 0 1-1.5-1.5L8.5 9Z" />
    <path d="M9 9V7a3 3 0 0 1 6 0v2M11 5.5h.01M13 5.5h.01" />
  </I>
)

export const Bolt = (p) => (
  <I {...p}>
    <path d="M13 3 5 13.5h6L10 21l8-10.5h-6L13 3Z" />
  </I>
)

export const Cloud = (p) => (
  <I {...p}>
    <path d="M7 18a4.5 4.5 0 1 1 .9-8.9A5.5 5.5 0 0 1 18.5 11 3.5 3.5 0 0 1 17.5 18H7Z" />
  </I>
)

export const PillSwap = (p) => (
  <I {...p}>
    <path d="M4 8h13l-3-3M20 16H7l3 3" />
  </I>
)

// tag key → icon
export const TAG_ICONS = {
  period: Drop,
  salty: Salt,
  sore: Bolt,
  low_mood: Cloud,
  bad_sleep: Moon,
  meds_changed: PillSwap
}
