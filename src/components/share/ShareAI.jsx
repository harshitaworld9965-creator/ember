import { useMemo, useState } from 'react'
import { buildAiReport } from '../../lib/aiReport'
import { shortLabel } from '../../lib/dates'
import styles from './ShareAI.module.css'

const PRESETS = [7, 10, 14, 30]

// "Share with AI": pick how many days, then copy or download a tidy summary for Gemini / ChatGPT.
export default function ShareAI({ data, care }) {
  const [days, setDays] = useState(7)
  const [custom, setCustom] = useState('')
  const [includeCare, setIncludeCare] = useState(true)
  const [includeMeds, setIncludeMeds] = useState(true)
  const [msg, setMsg] = useState('')

  const n = custom !== '' ? Math.min(365, Math.max(1, parseInt(custom, 10) || 0)) : days
  const valid = n >= 1
  const report = useMemo(
    () => (valid ? buildAiReport(data, care, { days: n, includeCare, includeMeds }) : null),
    [data, care, n, valid, includeCare, includeMeds]
  )

  async function copy() {
    try {
      await navigator.clipboard.writeText(report.text)
      setMsg('Copied ✓ Paste it into Gemini or ChatGPT.')
    } catch {
      setMsg("Couldn't copy here. Use Download instead.")
    }
  }

  function download() {
    const blob = new Blob([report.text], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ember-${report.from}-to-${report.to}.txt`
    a.click()
    URL.revokeObjectURL(url)
    setMsg('Downloaded ✓ Attach the file in Gemini or ChatGPT.')
  }

  return (
    <section className={styles.card}>
      <h2>Share with AI</h2>
      <p className={styles.hint}>
        A tidy summary of your days, with a question already at the top. Copy it or download it, then give it to
        Gemini or ChatGPT to see how you're doing.
      </p>

      <div className={styles.chips} role="group" aria-label="How many days">
        {PRESETS.map((d) => (
          <button
            key={d}
            className={custom === '' && days === d ? styles.on : ''}
            onClick={() => {
              setDays(d)
              setCustom('')
              setMsg('')
            }}
          >
            {d} days
          </button>
        ))}
        <label className={`${styles.custom} ${custom !== '' ? styles.on : ''}`}>
          <input
            inputMode="numeric"
            placeholder="Other"
            value={custom}
            onChange={(e) => {
              setCustom(e.target.value.replace(/\D/g, '').slice(0, 3))
              setMsg('')
            }}
            aria-label="Number of days"
            style={custom !== '' ? { width: `${custom.length + 0.6}ch` } : undefined}
          />
          {custom !== '' && <span>days</span>}
        </label>
      </div>

      {report && (
        <p className={styles.range}>
          {shortLabel(report.from)} → {shortLabel(report.to)} · {n} {n === 1 ? 'day' : 'days'}
        </p>
      )}

      <div className={styles.toggles}>
        <label>
          <input type="checkbox" checked={includeCare} onChange={(e) => setIncludeCare(e.target.checked)} />
          Mood, energy & sleep
        </label>
        <label>
          <input type="checkbox" checked={includeMeds} onChange={(e) => setIncludeMeds(e.target.checked)} />
          Meds & rough days
        </label>
      </div>

      <div className={styles.btns}>
        <button disabled={!report} onClick={copy}>
          Copy
        </button>
        <button disabled={!report} onClick={download}>
          Download
        </button>
      </div>
      {msg && <p className={styles.msg}>{msg}</p>}
    </section>
  )
}
