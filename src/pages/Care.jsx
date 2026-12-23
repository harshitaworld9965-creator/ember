import { useMemo, useState } from 'react'
import Modal from '../components/Modal'
import SleepForm from '../components/care/SleepForm'
import { MoodFace, SleepRows, MiniBars } from '../components/care/CareCharts'
import { Plus, Check, Close, Pencil, ChevronLeft, ChevronRight } from '../components/Icons'
import { todayKey, lastNDays, shortLabel, parseKey, formatHeaderDate } from '../lib/dates'
import { gymByDay, dayMetaByDay, stepsByDay } from '../lib/stats'
import { ENERGY, ENERGY_LEVELS, LEVELS, MOODS, CHEERS, MILESTONE_STEPS, linkedKind } from '../lib/care/routine'
import { sleepForDay, totalHours, formatDuration, timeLabel, hoursBetween, dayOf } from '../lib/care/sleep'
import lumiTea from '../assets/illustrations/care/lumi-tea.webp'
import mimiHug from '../assets/illustrations/care/mimi-hug.webp'
import lumiSleepy from '../assets/illustrations/care/lumi-sleepy.webp'
import lumiHug from '../assets/illustrations/care/lumi-hug.webp'
import lumiCheer from '../assets/illustrations/care/lumi-cheering.webp'
import mimiCheer from '../assets/illustrations/care/mimi-cheering.webp'
import styles from '../components/care/Care.module.css'

// Care: Lumi & Mimi's self-care, inside Ember, on one page.
// Energy → a short care list for that energy → mood → sleep → soft streaks → charts.
// No streak fire, no "you missed" — blank days are fine.

const ENERGY_VALUE = { low: 1, medium: 2, high: 3 }
const pick = (list) => list[Math.floor(Math.random() * list.length)]
const cap1 = (s) => s[0].toUpperCase() + s.slice(1)

export default function Care({ data, care }) {
  const today = todayKey()
  const day = care.getDay(today)
  const [more, setMore] = useState(false) // "Did something else?" open
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(false)
  const [addingSleep, setAddingSleep] = useState(false)
  const [sleepDay, setSleepDay] = useState(null) // opened from the chart
  const [range, setRange] = useState(7)
  const [sleepView, setSleepView] = useState(7)
  const [cheer, setCheer] = useState(null)
  const [allTotals, setAllTotals] = useState(false)

  // Things Today already knows: gym sessions, meds, water
  const gymMap = useMemo(() => gymByDay(data.gym), [data.gym])
  const metaMap = useMemo(() => dayMetaByDay(data.dayMeta), [data.dayMeta])
  const stepMap = useMemo(() => stepsByDay(data.steps ?? []), [data.steps])
  const gymCount = useMemo(() => {
    const c = {}
    for (const g of data.gym ?? []) c[g.log_date] = (c[g.log_date] ?? 0) + 1
    return c
  }, [data.gym])
  const waterGoal = data.settings.water_goal ?? 3000
  const stepGoal = data.settings.step_goal ?? 3000
  const fromToday = (item, key) => {
    const kind = linkedKind(item.name)
    if (kind === 'gym') return Boolean(gymMap[key])
    if (kind === 'gym2') return (gymCount[key] ?? 0) >= 2
    if (kind === 'steps') return (stepMap[key] ?? 0) >= stepGoal
    if (kind === 'meds') return Boolean(metaMap[key]?.meds_taken)
    if (kind === 'water') return (metaMap[key]?.water_ml ?? 0) >= waterGoal
    return false
  }
  const doneOn = (item, key) => Boolean(care.days[key]?.done?.includes(item.id)) || fromToday(item, key)

  const maxLevel = ENERGY_LEVELS[day.energy] || 1
  const items = care.activeItems
  const suggestions = items.filter((it) => it.level <= maxLevel && !doneOn(it, today)).slice(0, 3)
  const doneToday = items.filter((it) => doneOn(it, today))
  const q = query.trim().toLowerCase()

  function tick(item) {
    if (fromToday(item, today) && !day.done.includes(item.id)) return // already logged on Today
    if (care.toggleDone(today, item.id)) {
      setCheer({ key: Date.now(), word: pick(CHEERS), img: pick([lumiCheer, mimiCheer]) })
      setTimeout(() => setCheer(null), 1400)
    }
  }

  // sleep today
  const todaysSleep = sleepForDay(care.sleep, today).sort((a, b) => new Date(a.start) - new Date(b.start))
  const sleptHours = totalHours(todaysSleep)

  // soft streaks + all-time
  const essentials = items.filter((it) => it.level === 1)
  const windowKeys = lastNDays(range)
  const allKeys = useMemo(() => {
    const set = new Set([...Object.keys(care.days), ...Object.keys(gymMap), ...Object.keys(metaMap), ...Object.keys(stepMap)])
    return [...set]
  }, [care.days, gymMap, metaMap, stepMap])
  const totals = items
    .map((it) => ({ ...it, total: allKeys.filter((k) => doneOn(it, k)).length }))
    .filter((it) => it.total > 0)
    .sort((a, b) => b.total - a.total)
  const chartKeys = lastNDays(14)

  if (care.loading) {
    return (
      <div className={styles.page}>
        <Header />
        <p className={styles.muted}>Loading your care…</p>
      </div>
    )
  }

  if (care.missing) {
    return (
      <div className={styles.page}>
        <Header />
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>One setup step</h2>
          <p className={styles.note}>
            Care uses Lumi &amp; Mimi's tables, and this Supabase project doesn't have them yet. In Supabase, open the SQL
            Editor, paste in <b>supabase/add-v7.sql</b> and click Run. Then come back here.
          </p>
          <button className={styles.btnPrimary} onClick={care.reload}>
            I've run it, check again
          </button>
        </section>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <Header />

      <div className={styles.cols}>
        <div className={styles.col}>
          {/* ---------- Energy ---------- */}
          <section className={styles.card}>
            <h2 className={styles.cardTitle}>How's your energy today?</h2>
            <div className={styles.pills} role="group" aria-label="Energy">
              {ENERGY.map((e) => (
                <button
                  key={e}
                  className={`${styles.pill} ${day.energy === e ? styles.pillOn : ''}`}
                  aria-pressed={day.energy === e}
                  onClick={() => care.updateDay(today, { energy: day.energy === e ? null : e })}
                >
                  {cap1(e)}
                </button>
              ))}
            </div>
            {day.energy === 'low' && (
              <div className={styles.gentle}>
                <img src={mimiHug} alt="" />
                <p>Low days are okay. Just the essentials, and rest counts too.</p>
              </div>
            )}
          </section>

          {/* ---------- Self-care ---------- */}
          <section className={styles.card}>
            <div className={styles.cardHead}>
              <h2 className={styles.cardTitle}>Self-care</h2>
              <button className={styles.iconBtn} onClick={() => setEditing(true)} aria-label="Edit my list">
                <Pencil size={15} />
              </button>
            </div>

            {suggestions.length > 0 ? (
              <>
                <p className={styles.label}>Maybe</p>
                <div className={styles.chipRow}>
                  {suggestions.map((it) => (
                    <button key={it.id} className={styles.careChip} onClick={() => tick(it)}>
                      <span className={styles.itemEmoji}>{it.emoji}</span> {it.name}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className={styles.gentle}>
                <img src={lumiHug} alt="" />
                <p>That's everything for today's energy. Rest counts too.</p>
              </div>
            )}

            {doneToday.length > 0 && (
              <>
                <p className={styles.label}>Done today</p>
                <div className={styles.chipRow}>
                  {doneToday.map((it) => {
                    const linked = fromToday(it, today) && !day.done.includes(it.id)
                    return (
                      <button
                        key={it.id}
                        className={`${styles.careChip} ${styles.careChipDone}`}
                        onClick={() => tick(it)}
                        title={linked ? 'Logged on Today' : 'Tap to undo'}
                      >
                        <Check size={14} /> {it.name}
                        {linked && <span className={styles.fromToday}>· Today</span>}
                      </button>
                    )
                  })}
                </div>
              </>
            )}

            <button className={styles.moreBtn} onClick={() => setMore((v) => !v)} aria-expanded={more}>
              {more ? 'Hide the full list' : 'Did something else?'}
            </button>

            {more && (
              <div className={styles.moreBox}>
                <input
                  className={styles.search}
                  placeholder="What did you do?"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Search your care list"
                />
                {[1, 2, 3].map((level) => {
                  const list = items.filter((it) => it.level === level && (!q || it.name.toLowerCase().includes(q)))
                  if (!list.length) return null
                  return (
                    <div key={level}>
                      <p className={styles.label}>
                        {LEVELS[level].name}
                        {level > maxLevel && <span className={styles.muted}> · optional today</span>}
                      </p>
                      {list.map((it) => {
                        const done = doneOn(it, today)
                        return (
                          <button
                            key={it.id}
                            className={`${styles.tickRow} ${done ? styles.tickRowDone : ''}`}
                            onClick={() => tick(it)}
                            aria-pressed={done}
                          >
                            <span className={styles.box}>{done && <Check size={14} />}</span>
                            <span className={styles.itemEmoji}>{it.emoji}</span>
                            <span>{it.name}</span>
                          </button>
                        )
                      })}
                    </div>
                  )
                })}
                {q && !items.some((it) => it.name.toLowerCase().includes(q)) && (
                  <p className={styles.muted}>Nothing called that on your list. Tap the pencil to add it.</p>
                )}
              </div>
            )}
          </section>

          {/* ---------- Mood ---------- */}
          <section className={styles.card}>
            <h2 className={styles.cardTitle}>How are you feeling?</h2>
            <div className={styles.moods}>
              {MOODS.map((m) => (
                <button
                  key={m.value}
                  className={`${styles.mood} ${day.mood === m.value ? styles.moodOn : ''}`}
                  aria-pressed={day.mood === m.value}
                  onClick={() => care.updateDay(today, { mood: day.mood === m.value ? null : m.value })}
                >
                  <MoodFace value={m.value} />
                  <span>{m.label}</span>
                </button>
              ))}
            </div>
            <p className={styles.mutedCenter}>Any answer is fine. You can change it later.</p>
          </section>

          {/* ---------- Sleep ---------- */}
          <section className={styles.card}>
            <div className={styles.sleepTop}>
              <img src={lumiSleepy} alt="" />
              <div>
                <h2 className={styles.cardTitle}>Sleep</h2>
                <p className={styles.sleepBig}>
                  {todaysSleep.length ? formatDuration(sleptHours) : day.no_sleep ? 'None' : 'Not logged yet'}
                </p>
                {todaysSleep.length > 1 && <p className={styles.muted}>in {todaysSleep.length} chunks</p>}
              </div>
            </div>

            {todaysSleep.length > 0 && <DayStrip sleep={care.sleep} dayKey={today} />}
            {todaysSleep.map((c) => (
              <div key={c.id} className={styles.chunk}>
                <span>
                  {timeLabel(c.start)} – {timeLabel(c.end)}
                </span>
                <span className={styles.muted}>{formatDuration(hoursBetween(c.start, c.end))}</span>
                <button className={styles.iconBtn} onClick={() => care.deleteSleep(c.id)} aria-label="Remove this sleep">
                  <Close size={14} />
                </button>
              </div>
            ))}

            {day.no_sleep && !todaysSleep.length && (
              <div className={styles.noSleep}>
                <span>Marked as no sleep</span>
                <button className={styles.linkBtn} onClick={() => care.setNoSleep(today, false)}>
                  Undo
                </button>
              </div>
            )}

            {addingSleep ? (
              <SleepForm
                sleep={care.sleep}
                onSave={(s, e) => {
                  care.addSleep(s, e)
                  setAddingSleep(false)
                }}
                onCancel={() => setAddingSleep(false)}
              />
            ) : (
              <>
                <p className={styles.question}>Did you sleep since last time?</p>
                <div className={styles.pair}>
                  <button className={styles.btnPrimary} onClick={() => setAddingSleep(true)}>
                    <Plus size={16} /> Yes, add it
                  </button>
                </div>
                {todaysSleep.length === 0 && !day.no_sleep && (
                  <button className={styles.linkBtnCenter} onClick={() => care.setNoSleep(today, true)}>
                    I didn't sleep at all last night
                  </button>
                )}
                <p className={styles.mutedCenter}>Forgot a night? Tap Yes and choose Yesterday or pick a date.</p>
              </>
            )}
          </section>
        </div>

        <div className={styles.col}>
          {/* ---------- Soft streaks ---------- */}
          <section className={styles.card}>
            <div className={styles.cardHead}>
              <h2 className={styles.cardTitle}>Essentials</h2>
              <div className={styles.seg}>
                {[7, 30].map((n) => (
                  <button key={n} className={range === n ? styles.segOn : ''} onClick={() => setRange(n)}>
                    {n} days
                  </button>
                ))}
              </div>
            </div>
            <p className={styles.muted}>Missing a day barely moves these.</p>
            <div className={styles.softList}>
              {essentials.map((it) => {
                const n = windowKeys.filter((k) => doneOn(it, k)).length
                return (
                  <div key={it.id} className={styles.soft}>
                    <span className={styles.itemEmoji}>{it.emoji}</span>
                    <span className={styles.softName}>{it.name}</span>
                    {range === 7 ? (
                      <span className={styles.softDots}>
                        {windowKeys.map((k) => (
                          <i key={k} className={doneOn(it, k) ? styles.dotOn : ''} />
                        ))}
                      </span>
                    ) : (
                      <span className={styles.softBar}>
                        <span style={{ width: `${(n / range) * 100}%` }} />
                      </span>
                    )}
                    <span className={styles.softNum}>
                      {n} of {range}
                    </span>
                  </div>
                )
              })}
            </div>
          </section>

          {/* ---------- All-time (only goes up) ---------- */}
          <section className={styles.card}>
            <h2 className={styles.cardTitle}>All-time</h2>
            <p className={styles.muted}>These only ever go up.</p>
            {totals.length === 0 ? (
              <p className={styles.muted}>Your first tick will show up here.</p>
            ) : (
              <div className={styles.badges}>
                {(allTotals ? totals : totals.slice(0, 8)).map((it) => {
                  const reached = [...MILESTONE_STEPS].reverse().find((s) => it.total >= s)
                  return (
                    <div key={it.id} className={styles.badge}>
                      <span className={styles.itemEmoji}>{it.emoji}</span>
                      <strong>{it.total}</strong>
                      <span>{it.name}</span>
                      {reached >= 10 && <em>{reached}</em>}
                    </div>
                  )
                })}
              </div>
            )}
            {totals.length > 8 && (
              <button className={styles.moreBtn} onClick={() => setAllTotals((v) => !v)}>
                {allTotals ? 'Show fewer' : `Show all ${totals.length}`}
              </button>
            )}
          </section>

          {/* ---------- Charts ---------- */}
          <section className={styles.card}>
            <div className={styles.cardHead}>
              <h2 className={styles.cardTitle}>Sleep, lately</h2>
              <div className={styles.seg}>
                {[7, 30].map((n) => (
                  <button key={n} className={sleepView === n ? styles.segOn : ''} onClick={() => setSleepView(n)}>
                    {n === 7 ? 'Week' : 'Month'}
                  </button>
                ))}
              </div>
            </div>
            <SleepRows sleep={care.sleep} days={care.days} count={sleepView} onOpenDay={setSleepDay} />
          </section>

          <section className={styles.card}>
            <h2 className={styles.cardTitle}>Mood and energy · 2 weeks</h2>
            <MiniBars label="Mood" keys={chartKeys} max={5} value={(k) => care.days[k]?.mood} tone="barMood" />
            <MiniBars label="Energy" keys={chartKeys} max={3} value={(k) => ENERGY_VALUE[care.days[k]?.energy]} tone="barEnergy" />
          </section>
        </div>
      </div>

      {/* little cheer after ticking something */}
      {cheer && (
        <div className={styles.cheer} key={cheer.key} aria-live="polite">
          <img src={cheer.img} alt="" />
          <span>{cheer.word}</span>
        </div>
      )}

      {editing && <EditList care={care} onClose={() => setEditing(false)} />}
      {sleepDay && <SleepDaySheet care={care} dayKey={sleepDay} setDayKey={setSleepDay} onClose={() => setSleepDay(null)} />}
    </div>
  )
}

function Header() {
  return (
    <header className={styles.header}>
      <div>
        <h1 className={styles.title}>Care</h1>
        <p className={styles.date}>{formatHeaderDate(todayKey())}</p>
      </div>
      <img src={lumiTea} alt="" className={styles.headerArt} />
    </header>
  )
}

// a 24-hour bar with one day's sleep shaded
function DayStrip({ sleep, dayKey }) {
  const start = parseKey(dayKey).getTime()
  const end = start + 864e5
  // pieces that count for the next day (you woke up tomorrow) show lighter
  const segs = sleep
    .map((s) => [Math.max(new Date(s.start).getTime(), start), Math.min(new Date(s.end).getTime(), end), dayOf(s.end) !== dayKey])
    .filter(([a, b]) => b > a)
  return (
    <div className={styles.strip}>
      <div className={styles.stripTrack}>
        {segs.map(([a, b, other], i) => (
          <span
            key={i}
            className={other ? styles.otherDay : ''}
            style={{ left: `${((a - start) / 864e5) * 100}%`, width: `${((b - a) / 864e5) * 100}%` }}
          />
        ))}
      </div>
      <div className={styles.stripLabels}>
        <span>12 am</span>
        <span>6 am</span>
        <span>12 pm</span>
        <span>6 pm</span>
        <span>12 am</span>
      </div>
    </div>
  )
}

// ---------- One day's sleep, opened from the chart ----------
function SleepDaySheet({ care, dayKey, setDayKey, onClose }) {
  const [adding, setAdding] = useState(false)
  const today = todayKey()
  const chunks = sleepForDay(care.sleep, dayKey).sort((a, b) => new Date(a.start) - new Date(b.start))
  const marked = care.days[dayKey]?.no_sleep
  const go = (n) => {
    const d = parseKey(dayKey)
    d.setDate(d.getDate() + n)
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    if (k <= today) {
      setDayKey(k)
      setAdding(false)
    }
  }

  return (
    <Modal title="Sleep" onClose={onClose}>
      <div className={styles.dayNav}>
        <button className={styles.iconBtn} onClick={() => go(-1)} aria-label="Previous day">
          <ChevronLeft size={16} />
        </button>
        <span>{dayKey === today ? 'Today' : shortLabel(dayKey)}</span>
        <button className={styles.iconBtn} onClick={() => go(1)} disabled={dayKey === today} aria-label="Next day">
          <ChevronRight size={16} />
        </button>
      </div>

      {chunks.length > 0 ? (
        <>
          <p className={styles.sleepBig}>
            {formatDuration(totalHours(chunks))}
            {chunks.length > 1 ? <small> in {chunks.length} chunks</small> : null}
          </p>
          <DayStrip sleep={care.sleep} dayKey={dayKey} />
          {chunks.map((c) => (
            <div key={c.id} className={styles.chunk}>
              <span>
                {timeLabel(c.start)} – {timeLabel(c.end)}
              </span>
              <span className={styles.muted}>{formatDuration(hoursBetween(c.start, c.end))}</span>
              <button className={styles.iconBtn} onClick={() => care.deleteSleep(c.id)} aria-label="Remove this sleep">
                <Close size={14} />
              </button>
            </div>
          ))}
        </>
      ) : marked ? (
        <div className={styles.noSleep}>
          <span>Marked as no sleep</span>
          <button className={styles.linkBtn} onClick={() => care.setNoSleep(dayKey, false)}>
            Undo
          </button>
        </div>
      ) : (
        <p className={styles.muted}>
          No sleep logged for this day. If you just forgot, leave it: blank days don't count in the average.
        </p>
      )}

      {adding ? (
        <SleepForm
          sleep={care.sleep}
          day={dayKey}
          onSave={(s, e) => {
            care.addSleep(s, e)
            setAdding(false)
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <div className={styles.pair}>
          {!chunks.length && !marked && (
            <button className={styles.btnSoft} onClick={() => care.setNoSleep(dayKey, true)}>
              I didn't sleep this day
            </button>
          )}
          <button className={styles.btnPrimary} onClick={() => setAdding(true)}>
            <Plus size={16} /> Add sleep
          </button>
        </div>
      )}
    </Modal>
  )
}

// ---------- Edit the care list (same as Lumi & Mimi's "My routine") ----------
function EditList({ care, onClose }) {
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState('')
  const [level, setLevel] = useState(1)

  function add(e) {
    e.preventDefault()
    if (!name.trim()) return
    care.addItem(name.trim(), emoji.trim(), level)
    setName('')
    setEmoji('')
  }

  return (
    <Modal title="My care list" onClose={onClose}>
      <p className={styles.muted}>Removing something keeps its history, so your all-time counts never go down.</p>
      {[1, 2, 3].map((lv) => (
        <div key={lv} className={styles.editGroup}>
          <p className={styles.label}>
            {LEVELS[lv].name} <span className={styles.muted}>· {LEVELS[lv].hint}</span>
          </p>
          {care.activeItems
            .filter((it) => it.level === lv)
            .map((it, i, arr) => (
              <div key={it.id} className={styles.editRow}>
                <span className={styles.itemEmoji}>{it.emoji}</span>
                <span className={styles.editName}>{it.name}</span>
                <button className={styles.iconBtn} disabled={i === 0} onClick={() => care.moveItem(it.id, -1)} aria-label="Move up">
                  <ChevronLeft size={14} style={{ transform: 'rotate(90deg)' }} />
                </button>
                <button
                  className={styles.iconBtn}
                  disabled={i === arr.length - 1}
                  onClick={() => care.moveItem(it.id, 1)}
                  aria-label="Move down"
                >
                  <ChevronRight size={14} style={{ transform: 'rotate(90deg)' }} />
                </button>
                <button className={styles.iconBtn} onClick={() => care.removeItem(it.id)} aria-label={`Remove ${it.name}`}>
                  <Close size={14} />
                </button>
              </div>
            ))}
        </div>
      ))}

      <form className={styles.addForm} onSubmit={add}>
        <p className={styles.label}>Add something</p>
        <div className={styles.addRow}>
          <input
            className={styles.emojiInput}
            value={emoji}
            onChange={(e) => setEmoji(e.target.value)}
            placeholder="✨"
            aria-label="Emoji (optional)"
            maxLength={4}
          />
          <input
            className={styles.search}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Floss"
            aria-label="Name"
          />
        </div>
        <div className={styles.chipRow}>
          {[1, 2, 3].map((lv) => (
            <button
              type="button"
              key={lv}
              className={`${styles.chip} ${level === lv ? styles.chipOn : ''}`}
              onClick={() => setLevel(lv)}
            >
              {LEVELS[lv].name}
            </button>
          ))}
        </div>
        <button className={styles.btnPrimary} type="submit" disabled={!name.trim()}>
          <Plus size={16} /> Add
        </button>
      </form>
    </Modal>
  )
}
