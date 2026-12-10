// Tiny line chart. values: array of numbers or null (null = no data that day).
export default function Sparkline({ values, width = 120, height = 44 }) {
  const pts = values.map((v, i) => ({ v, i })).filter((p) => p.v != null)
  if (pts.length < 2) {
    return (
      <svg width={width} height={height} aria-hidden="true">
        <text x={width / 2} y={height / 2 + 4} textAnchor="middle" fontSize="11" fill="var(--muted)">
          not enough data
        </text>
      </svg>
    )
  }
  const min = Math.min(...pts.map((p) => p.v))
  const max = Math.max(...pts.map((p) => p.v))
  const range = max - min || 1
  const pad = 6
  const x = (i) => pad + (i / (values.length - 1)) * (width - pad * 2)
  const y = (v) => pad + (1 - (v - min) / range) * (height - pad * 2)
  const d = pts.map((p, k) => `${k ? 'L' : 'M'}${x(p.i)},${y(p.v)}`).join(' ')
  const area = `${d} L${x(pts[pts.length - 1].i)},${height} L${x(pts[0].i)},${height} Z`

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <path d={area} fill="var(--accent-2-soft)" />
      <path d={d} fill="none" stroke="var(--accent-2)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {pts.map((p) => (
        <circle key={p.i} cx={x(p.i)} cy={y(p.v)} r="3.2" fill="var(--surface-strong)" stroke="var(--accent-2)" strokeWidth="2" />
      ))}
    </svg>
  )
}
