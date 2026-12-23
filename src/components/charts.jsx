import { useId, useState } from 'react'
import { weekdayLetter, parseKey, shortLabel } from '../lib/dates'
import styles from '../pages/Trends.module.css'

const W = 340
const H = 176
const PAD = { top: 16, right: 10, bottom: 24, left: 36 }
const innerW = W - PAD.left - PAD.right
const innerH = H - PAD.top - PAD.bottom

const fmtNum = (v) => Math.round(v).toLocaleString('en-IN')

// Round an axis maximum up to a "nice" number: 3,850 → 4,000, 244 → 250, 1,180 → 1,250
export function niceMax(v) {
  if (!v || v <= 0) return 1
  const pow = 10 ** Math.floor(Math.log10(v))
  for (const m of [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * pow >= v) return m * pow
  return 10 * pow
}

// Bar with rounder top corners (8px) and softer bottom corners (4px)
function barPath(x, y, w, h) {
  const rt = Math.min(8, w / 2, h / 2)
  const rb = Math.min(4, w / 2, h / 2)
  return [
    `M${x},${y + rt}`,
    `Q${x},${y} ${x + rt},${y}`,
    `L${x + w - rt},${y}`,
    `Q${x + w},${y} ${x + w},${y + rt}`,
    `L${x + w},${y + h - rb}`,
    `Q${x + w},${y + h} ${x + w - rb},${y + h}`,
    `L${x + rb},${y + h}`,
    `Q${x},${y + h} ${x},${y + h - rb}`,
    'Z'
  ].join(' ')
}

function xLabels(days) {
  if (days.length <= 7) return days.map((d, i) => ({ i, text: weekdayLetter(d) }))
  const idx = [0, Math.floor((days.length - 1) / 2), days.length - 1]
  return idx.map((i) => ({ i, text: shortLabel(days[i]) }))
}

/* ---------- Bar chart (calories, steps, gym) ----------
   Controlled: the card header shows the readout, so the selected day lives in the parent.
   target    = optional dashed goal line (the only dashed line on the chart)
   overIsBad = bars over the target turn red (calories)
   dimBelow  = bars under the target are lighter, so goal days stand out (steps)
   markEmpty = a 0 value is drawn as a small dot (gym day with no kcal entered)
   stacks    = optional, per day: [{ v, color, opacity }] from the bottom up, drawn inside the bar's
               rounded shape (used for "burned": gym 1, gym 2, steps) */
export function BarChart({ days, values, target = null, overIsBad, dimBelow, color, markEmpty, sel, onSel, stacks }) {
  const clipBase = useId().replace(/:/g, '')
  const raw = Math.max(target != null ? target * 1.15 : 0, ...values.map((v) => v ?? 0))
  const max = niceMax(raw)
  const slot = innerW / days.length
  const barW = Math.max(2, Math.min(18, slot * 0.6))
  const y = (v) => PAD.top + innerH * (1 - v / max)
  const base = PAD.top + innerH
  const showTracks = days.length <= 7

  return (
    <svg key={`${days.length}-${days[0]}`} viewBox={`0 0 ${W} ${H}`} className={styles.chart} role="img">
      {/* hairline gridlines at half and full height, with clean labels */}
      {[max / 2, max].map((g) => (
        <g key={g}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(g)} y2={y(g)} className={styles.grid} />
          <text x={PAD.left - 6} y={y(g) + 3} className={styles.axis} textAnchor="end">
            {fmtNum(g)}
          </text>
        </g>
      ))}
      <line x1={PAD.left} x2={W - PAD.right} y1={base} y2={base} className={styles.grid} />
      <text x={PAD.left - 6} y={base + 3} className={styles.axis} textAnchor="end">0</text>

      {days.map((d, i) => {
        const x = PAD.left + slot * i + (slot - barW) / 2
        const v = values[i]
        const faded = sel != null && sel !== i
        return (
          <g key={d} opacity={faded ? 0.45 : 1} className={styles.bar}>
            {/* soft full-height slot on the Week view, so empty days look intentional */}
            {showTracks && <rect x={x} y={PAD.top} width={barW} height={innerH} rx={barW / 2} className={styles.slot} />}
            {v === 0 && markEmpty && <circle cx={x + barW / 2} cy={base - 5} r={Math.min(4, barW / 2)} fill={color} />}
            {v > 0 && stacks?.[i] && (
              <g className={styles.barGrow} style={{ animationDelay: `${Math.min(i, 30) * (days.length > 14 ? 8 : 35)}ms` }}>
                <clipPath id={`${clipBase}-${i}`}>
                  <path d={barPath(x, y(v), barW, base - y(v))} />
                </clipPath>
                <g clipPath={`url(#${clipBase}-${i})`}>
                  {(() => {
                    let acc = 0
                    return stacks[i].map((seg, k) => {
                      if (!seg.v) return null
                      const top = y(acc + seg.v)
                      const h = y(acc) - top
                      acc += seg.v
                      return <rect key={k} x={x} y={top} width={barW} height={h + 0.5} fill={seg.color} opacity={seg.opacity ?? 1} />
                    })
                  })()}
                </g>
              </g>
            )}
            {v > 0 && !stacks?.[i] && (
              <path
                className={styles.barGrow}
                style={{ animationDelay: `${Math.min(i, 30) * (days.length > 14 ? 8 : 35)}ms` }}
                d={barPath(x, y(v), barW, base - y(v))}
                fill={overIsBad && target != null && v > target ? 'var(--danger)' : color}
                opacity={dimBelow && target != null && v < target ? 0.55 : 1}
              />
            )}
          </g>
        )
      })}

      {/* goal line: the only dashed line */}
      {target != null && (
        <>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(target)} y2={y(target)} className={styles.target} />
          <text x={W - PAD.right} y={y(target) - 5} textAnchor="end" className={styles.targetLabel}>
            {fmtNum(target)}
          </text>
        </>
      )}

      {xLabels(days).map((l) => {
        const wide = days.length > 7
        const anchor = wide && l.i === 0 ? 'start' : wide && l.i === days.length - 1 ? 'end' : 'middle'
        const lx = anchor === 'start' ? PAD.left : anchor === 'end' ? W - PAD.right : PAD.left + slot * l.i + slot / 2
        return (
          <text key={l.i} x={lx} y={H - 6} textAnchor={anchor} className={`${styles.axis} ${sel === l.i ? styles.axisOn : ''}`}>
            {l.text}
          </text>
        )
      })}

      {/* invisible tap targets */}
      {days.map((d, i) => (
        <rect
          key={'t' + d}
          x={PAD.left + slot * i}
          y={PAD.top}
          width={slot}
          height={innerH + PAD.bottom}
          fill="transparent"
          onClick={() => onSel(sel === i ? null : i)}
        />
      ))}
    </svg>
  )
}

/* ---------- Line chart (weight) ----------
   avg    = 7-day average (solid line + soft gradient fill) — your real direction
   plan   = planned weight (dashed) with a faint band
   values = daily weigh-ins: a thin faded line + small dots (turn the line off with dailyLine={false})
   marks  = per-day badges (alcohol first, then tags) just above the axis; short ranges stack two
   show   = which layers to draw: { daily, avg, plan } (all on by default)
   Controlled selection like BarChart. */
export function LineChart({ days, values, avg, plan, band, marks, todayIndex, color, planColor, sel, onSel, show = {} }) {
  const gid = useId().replace(/:/g, '')
  const on = { daily: true, avg: true, plan: true, ...show }
  if (!on.avg) avg = null
  if (!on.plan) {
    plan = null
    band = null
  }
  const pts = on.daily ? values.map((v, i) => ({ v, i })).filter((p) => p.v != null) : []
  const aPts = (avg ?? []).map((v, i) => ({ v, i })).filter((p) => p.v != null)
  const pPts = (plan ?? []).map((v, i) => ({ v, i })).filter((p) => p.v != null)
  const bPts = (band ?? []).map((b, i) => ({ b, i })).filter((p) => p.b != null)
  const top = PAD.top + 8 // room for the "Today" pill
  const ih = H - top - PAD.bottom - 12 // room for date numbers
  const slot = innerW / days.length
  const x = (i) => PAD.left + slot * i + slot / 2

  if (pts.length === 0 && pPts.length === 0 && aPts.length === 0) {
    return <p className={styles.empty}>No weight check-ins in this range yet.</p>
  }

  const all = [...pts.map((p) => p.v), ...aPts.map((p) => p.v), ...pPts.map((p) => p.v), ...bPts.flatMap((p) => [p.b.lo, p.b.hi])]
  const lo = Math.floor(Math.min(...all) - 0.5)
  const hi = Math.ceil(Math.max(...all) + 0.5)
  const base = top + ih
  const y = (v) => top + ih * (1 - (v - lo) / (hi - lo))
  const line = (arr) => arr.map((p, k) => `${k ? 'L' : 'M'}${x(p.i)},${y(p.v)}`).join(' ')

  const ad = line(aPts)
  const area = aPts.length > 1 ? `${ad} L${x(aPts[aPts.length - 1].i)},${base} L${x(aPts[0].i)},${base} Z` : ''
  const pd = line(pPts)
  const bandPath = bPts.length
    ? bPts.map((p, k) => `${k ? 'L' : 'M'}${x(p.i)},${y(p.b.hi)}`).join(' ') +
      ' ' +
      [...bPts].reverse().map((p) => `L${x(p.i)},${y(p.b.lo)}`).join(' ') +
      ' Z'
    : ''

  // Short ranges: date numbers under every day. Long ranges: first / Today / last.
  const short = days.length <= 16
  const labels = short
    ? days.map((dk, i) => ({ i, text: String(parseKey(dk).getDate()) }))
    : [0, todayIndex, days.length - 1]
        .filter((i, k, arr) => i != null && i >= 0 && arr.indexOf(i) === k && i !== todayIndex)
        .map((i) => ({ i, text: shortLabel(days[i]) }))

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={styles.chart} role="img">
      <defs>
        <linearGradient id={`fill${gid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.18" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* hairline grid + kg labels */}
      {[lo, (lo + hi) / 2, hi].map((g) => (
        <g key={g}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(g)} y2={y(g)} className={styles.grid} />
          <text x={PAD.left - 6} y={y(g) + 3} className={styles.axis} textAnchor="end">
            {Number.isInteger(g) ? g : g.toFixed(1)}
          </text>
        </g>
      ))}

      {/* today divider + pill */}
      {todayIndex != null && todayIndex >= 0 && (
        <g>
          <line x1={x(todayIndex)} x2={x(todayIndex)} y1={top} y2={base} className={styles.todayLine} />
          <rect x={x(todayIndex) - 18} y={top - 13} width="36" height="13" rx="6.5" className={styles.todayPill} />
          <text x={x(todayIndex)} y={top - 3.5} textAnchor="middle" className={styles.todayText}>
            Today
          </text>
        </g>
      )}

      {/* plan: faint band + dashed line */}
      {bandPath && <path d={bandPath} fill={planColor} opacity="0.08" />}
      {pd && (
        <path d={pd} fill="none" stroke={planColor} strokeWidth="2.5" strokeDasharray="6 5" strokeLinecap="round" strokeLinejoin="round" />
      )}

      {/* daily weigh-ins: thin faded line (bridges missed days) + small dots */}
      {pts.length > 1 && (
        <path
          d={line(pts)}
          fill="none"
          stroke={color}
          strokeWidth="1.5"
          strokeOpacity="0.3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
      {pts.map((p) => (
        <circle
          key={'d' + p.i}
          cx={x(p.i)}
          cy={y(p.v)}
          r={sel === p.i ? 4.5 : days.length > 60 ? 1.8 : 2.6}
          fill={color}
          opacity={sel === p.i ? 0.9 : 0.4}
        />
      ))}

      {/* 7-day average: gradient fill + solid line + ring on the latest point */}
      {area && <path key={`area-${days.length}-${days[0]}`} d={area} fill={`url(#fill${gid})`} className={styles.fadeIn} />}
      {aPts.length > 1 && (
        <path
          key={`avg-${days.length}-${days[0]}`}
          d={ad}
          pathLength={1}
          className={styles.lineDraw}
          fill="none"
          stroke={color}
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
      {aPts.length > 0 && (
        <circle
          cx={x(aPts[aPts.length - 1].i)}
          cy={y(aPts[aPts.length - 1].v)}
          r="4"
          fill="var(--surface-strong)"
          stroke={color}
          strokeWidth="2.5"
        />
      )}

      {/* selected day's planned point */}
      {sel != null && plan?.[sel] != null && (
        <circle cx={x(sel)} cy={y(plan[sel])} r="4.5" fill="var(--surface-strong)" stroke={planColor} strokeWidth="2.5" />
      )}

      {/* day tags: small anchored badges just above the axis */}
      {marks?.map((m, i) => {
        if (!m?.length) return null
        const faded = sel != null && sel !== i ? 0.5 : 1
        // Long ranges: badges would overlap, so draw small dots instead (wine = alcohol, grey = tag)
        if (slot < 14) {
          return (
            <g key={'m' + i} opacity={faded}>
              {m.slice(0, 2).map((b, k) => (
                <circle
                  key={k}
                  cx={x(i)}
                  cy={base - 5 - k * 7}
                  r={Math.min(3, slot / 2)}
                  fill={b.key === 'alcohol' ? '#b8325e' : 'var(--muted)'}
                  opacity={b.key === 'alcohol' ? 0.9 : 0.55}
                />
              ))}
            </g>
          )
        }
        const r = 8
        const shown = days.length <= 31 ? m.slice(0, 2) : m.slice(0, 1)
        return (
          <g key={'m' + i} opacity={faded}>
            {shown.map((b, k) => (
              <g key={k}>
                <circle cx={x(i)} cy={base - 9 - k * (r * 2 + 2)} r={r} className={styles.markBadge} />
                <text x={x(i)} y={base - 6 - k * (r * 2 + 2)} textAnchor="middle" fontSize={9}>
                  {b.emoji}
                </text>
              </g>
            ))}
          </g>
        )
      })}

      {/* x-axis */}
      <line x1={PAD.left} x2={W - PAD.right} y1={base} y2={base} className={styles.grid} />
      {labels.map((l) => {
        const anchor = !short && l.i === 0 ? 'start' : !short && l.i === days.length - 1 ? 'end' : 'middle'
        const lx = anchor === 'start' ? PAD.left : anchor === 'end' ? W - PAD.right : x(l.i)
        return (
          <text
            key={l.i}
            x={lx}
            y={base + 14}
            textAnchor={anchor}
            className={`${styles.axis} ${sel === l.i ? styles.axisOn : ''} ${l.i === todayIndex ? styles.axisToday : ''}`}
          >
            {l.text}
          </text>
        )
      })}

      {days.map((dkey, i) => (
        <rect
          key={dkey}
          x={PAD.left + slot * i}
          y={top}
          width={slot}
          height={ih + 18}
          fill="transparent"
          onClick={() => onSel(sel === i ? null : i)}
        />
      ))}
    </svg>
  )
}
