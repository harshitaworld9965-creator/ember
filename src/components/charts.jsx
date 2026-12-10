import { useState } from 'react'
import { shortLabel, weekdayLetter } from '../lib/dates'
import styles from '../pages/Trends.module.css'

const W = 340
const H = 170
const PAD = { top: 14, right: 10, bottom: 24, left: 34 }
const innerW = W - PAD.left - PAD.right
const innerH = H - PAD.top - PAD.bottom

function xLabels(days) {
  if (days.length <= 7) return days.map((d, i) => ({ i, text: weekdayLetter(d) }))
  const idx = [0, Math.floor((days.length - 1) / 2), days.length - 1]
  return idx.map((i) => ({ i, text: shortLabel(days[i]) }))
}

// Shows the tapped value above the chart
function Readout({ sel, days, format }) {
  if (sel == null) return <p className={styles.readout}>Tap a day to see its value</p>
  return (
    <p className={styles.readout}>
      <strong>{shortLabel(days[sel.i])}</strong> · {sel.v == null ? 'no entry' : format(sel.v)}
    </p>
  )
}

/* ---------- Bar chart (calories, steps) ---------- */
// target is optional (no dashed line when left out). markEmpty draws a small dot for 0 values.
export function BarChart({ days, values, target = null, overIsBad, color, format, markEmpty }) {
  const [sel, setSel] = useState(null)
  const max = Math.max(target != null ? target * 1.25 : 0, ...values.map((v) => (v ?? 0) * 1.1)) || 1
  const slot = innerW / days.length
  const barW = Math.max(2, Math.min(26, slot * 0.62))
  const y = (v) => PAD.top + innerH * (1 - v / max)

  return (
    <>
      <Readout sel={sel} days={days} format={format} />
      <svg viewBox={`0 0 ${W} ${H}`} className={styles.chart} role="img">
        {/* y-axis labels */}
        <text x={PAD.left - 6} y={PAD.top + 4} className={styles.axis} textAnchor="end">
          {Math.round(max).toLocaleString('en-IN')}
        </text>
        <text x={PAD.left - 6} y={PAD.top + innerH} className={styles.axis} textAnchor="end">0</text>
        <line x1={PAD.left} x2={W - PAD.right} y1={PAD.top + innerH} y2={PAD.top + innerH} className={styles.grid} />

        {values.map((v, i) => {
          if (v == null) return null
          if (v === 0) {
            if (!markEmpty) return null
            return <circle key={i} cx={PAD.left + slot * i + slot / 2} cy={PAD.top + innerH - 5} r={Math.min(4, barW / 2)} fill={color} />
          }
          const x = PAD.left + slot * i + (slot - barW) / 2
          const over = target != null && v > target
          const fill = overIsBad && over ? 'var(--danger)' : color
          return (
            <rect
              key={i}
              x={x}
              y={y(v)}
              width={barW}
              height={PAD.top + innerH - y(v)}
              rx={Math.min(6, barW / 2)}
              fill={fill}
              opacity={sel && sel.i !== i ? 0.45 : 1}
              className={styles.bar}
            />
          )
        })}

        {/* target line */}
        {target != null && (
          <>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(target)} y2={y(target)} className={styles.target} />
            <text x={W - PAD.right} y={y(target) - 5} textAnchor="end" className={styles.targetLabel}>
              {target.toLocaleString('en-IN')}
            </text>
          </>
        )}

        {xLabels(days).map((l) => (
          <text key={l.i} x={PAD.left + slot * l.i + slot / 2} y={H - 6} textAnchor="middle" className={styles.axis}>
            {l.text}
          </text>
        ))}

        {/* invisible tap targets */}
        {days.map((d, i) => (
          <rect
            key={d}
            x={PAD.left + slot * i}
            y={PAD.top}
            width={slot}
            height={innerH}
            fill="transparent"
            onClick={() => setSel(sel?.i === i ? null : { i, v: values[i] })}
          />
        ))}
      </svg>
    </>
  )
}

/* ---------- Line chart (weight) ---------- */
// Two lines + faint dots:
//   avg    = your 7-day average weight (solid purple line + soft fill) — your real direction
//   plan   = planned weight for each day (dashed orange), with a faint band around it
//   values = each day's actual weigh-in, drawn as small faint dots (no connecting line)
// todayIndex draws a thin "today" marker; days after it are the future.
// marks = per-day list of tags ({ emoji, label }) shown as small markers along the bottom
export function LineChart({ days, values, avg, plan, band, marks, todayIndex, color, planColor, format }) {
  const [sel, setSel] = useState(null)
  const pts = values.map((v, i) => ({ v, i })).filter((p) => p.v != null)
  const aPts = (avg ?? []).map((v, i) => ({ v, i })).filter((p) => p.v != null)
  const pPts = (plan ?? []).map((v, i) => ({ v, i })).filter((p) => p.v != null)
  const bPts = (band ?? []).map((b, i) => ({ b, i })).filter((p) => p.b != null)
  const slot = innerW / days.length
  const x = (i) => PAD.left + slot * i + slot / 2

  if (pts.length === 0 && pPts.length === 0) {
    return <p className={styles.empty}>No weight check-ins in this range yet.</p>
  }

  // Y-axis fits weigh-ins, the average and the visible plan, with ~0.5 kg padding
  const all = [
    ...pts.map((p) => p.v),
    ...aPts.map((p) => p.v),
    ...pPts.map((p) => p.v),
    ...bPts.flatMap((p) => [p.b.lo, p.b.hi])
  ]
  const lo = Math.floor(Math.min(...all) - 0.5)
  const hi = Math.ceil(Math.max(...all) + 0.5)
  const y = (v) => PAD.top + innerH * (1 - (v - lo) / (hi - lo))
  const line = (arr) => arr.map((p, k) => `${k ? 'L' : 'M'}${x(p.i)},${y(p.v)}`).join(' ')

  const ad = line(aPts)
  const area = aPts.length > 1
    ? `${ad} L${x(aPts[aPts.length - 1].i)},${PAD.top + innerH} L${x(aPts[0].i)},${PAD.top + innerH} Z`
    : ''
  const pd = line(pPts)
  const bandPath = bPts.length
    ? bPts.map((p, k) => `${k ? 'L' : 'M'}${x(p.i)},${y(p.b.hi)}`).join(' ') +
      ' ' +
      [...bPts].reverse().map((p) => `L${x(p.i)},${y(p.b.lo)}`).join(' ') +
      ' Z'
    : ''

  // Tap readout: date · weighed · 7-day avg · plan
  const parts = []
  if (sel) {
    parts.push(values[sel.i] == null ? 'no weigh-in' : `weighed ${format(values[sel.i])}`)
    if (avg?.[sel.i] != null) parts.push(`avg ${format(avg[sel.i])}`)
    if (plan?.[sel.i] != null) parts.push(`plan ${format(plan[sel.i])}`)
    if (marks?.[sel.i]?.length) parts.push(marks[sel.i].map((m) => `${m.emoji} ${m.label}`).join(', '))
  }

  // Wider ranges get first / today / last labels
  const labels =
    days.length <= 16
      ? days.map((dk, i) => ({ i, text: weekdayLetter(dk) }))
      : [0, todayIndex, days.length - 1]
          .filter((i, k, arr) => i != null && i >= 0 && arr.indexOf(i) === k)
          .map((i) => ({ i, text: i === todayIndex ? 'Today' : shortLabel(days[i]) }))

  return (
    <>
      <p className={styles.readout}>
        {sel ? (
          <>
            <strong>{shortLabel(days[sel.i])}</strong> · {parts.join(' · ')}
          </>
        ) : (
          'Tap a day to compare with the plan'
        )}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className={styles.chart} role="img">
        <text x={PAD.left - 6} y={PAD.top + 4} className={styles.axis} textAnchor="end">{hi}</text>
        <text x={PAD.left - 6} y={PAD.top + innerH} className={styles.axis} textAnchor="end">{lo}</text>
        <line x1={PAD.left} x2={W - PAD.right} y1={PAD.top + innerH} y2={PAD.top + innerH} className={styles.grid} />

        {/* today marker */}
        {todayIndex != null && todayIndex >= 0 && (
          <line x1={x(todayIndex)} x2={x(todayIndex)} y1={PAD.top} y2={PAD.top + innerH} className={styles.todayLine} />
        )}

        {/* plan: faint band + dashed line */}
        {bandPath && <path d={bandPath} fill={planColor} opacity="0.08" />}
        {pd && (
          <path
            d={pd}
            fill="none"
            stroke={planColor}
            strokeWidth="2.5"
            strokeDasharray="6 5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* daily weigh-ins: small faint dots, no line */}
        {pts.map((p) => (
          <circle
            key={'d' + p.i}
            cx={x(p.i)}
            cy={y(p.v)}
            r={sel?.i === p.i ? 4.5 : days.length > 60 ? 1.8 : 2.6}
            fill={color}
            opacity={sel?.i === p.i ? 0.9 : 0.3}
          />
        ))}

        {/* 7-day average: the solid purple line */}
        {area && <path d={area} fill={color} opacity="0.08" />}
        {aPts.length > 1 && (
          <path d={ad} fill="none" stroke={color} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        )}
        {aPts.length > 0 && (
          // dot at the latest average point
          <circle
            cx={x(aPts[aPts.length - 1].i)}
            cy={y(aPts[aPts.length - 1].v)}
            r="4"
            fill="var(--surface-strong)"
            stroke={color}
            strokeWidth="2.5"
          />
        )}

        {/* day tags: small markers just above the x-axis */}
        {marks?.map((m, i) =>
          m?.length ? (
            <text
              key={'m' + i}
              x={x(i)}
              y={PAD.top + innerH - 4}
              textAnchor="middle"
              fontSize={days.length > 40 ? 7 : 10}
              opacity={sel && sel.i !== i ? 0.5 : 1}
            >
              {m[0].emoji}
            </text>
          ) : null
        )}

        {/* selected day's planned point */}
        {sel && plan?.[sel.i] != null && (
          <circle cx={x(sel.i)} cy={y(plan[sel.i])} r="4.5" fill="var(--surface-strong)" stroke={planColor} strokeWidth="2.5" />
        )}

        {labels.map((l) => {
          // keep the first/last date labels inside the chart on wide ranges
          const anchor = days.length > 16 && l.i === 0 ? 'start' : days.length > 16 && l.i === days.length - 1 ? 'end' : 'middle'
          const lx = anchor === 'start' ? PAD.left : anchor === 'end' ? W - PAD.right : x(l.i)
          return (
            <text key={l.i} x={lx} y={H - 6} textAnchor={anchor} className={styles.axis}>
              {l.text}
            </text>
          )
        })}

        {days.map((dkey, i) => (
          <rect
            key={dkey}
            x={PAD.left + slot * i}
            y={PAD.top}
            width={slot}
            height={innerH}
            fill="transparent"
            onClick={() => setSel(sel?.i === i ? null : { i, v: values[i] })}
          />
        ))}
      </svg>
    </>
  )
}
