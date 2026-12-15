import { useMemo, useState } from 'react'
import Modal from '../components/Modal'
import { dayTitle } from '../lib/dates'
import styles from './Proud.module.css'

// Things I'm Proud Of — a private diary.
// No streaks, no counts, no goals, no reminders. Just entries, kept safe.

export const PROUD_PROMPT = 'What is something I am proud of myself for today?'
const PAGE = 40 // entries shown before "Show older"

const timeOf = (iso) =>
  new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })

const fullDate = (iso) =>
  new Date(iso).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

// ---------- Write / edit sheet ----------
function EntrySheet({ entry, onSave, onClose }) {
  const editing = Boolean(entry)
  const [text, setText] = useState(entry?.body ?? '')
  const [showPrompt, setShowPrompt] = useState(Boolean(entry?.prompt))
  const [saving, setSaving] = useState(false)
  const ok = text.trim().length > 0 && text.trim() !== (entry?.body ?? '').trim()

  async function save() {
    if (!ok || saving) return
    setSaving(true)
    const done = await onSave(text.trim(), showPrompt ? PROUD_PROMPT : null)
    setSaving(false)
    if (done !== false) onClose()
  }

  return (
    <Modal title={editing ? 'Edit entry' : 'Something I’m proud of'} onClose={onClose}>
      {!editing && (
        <button
          type="button"
          className={`${styles.promptToggle} ${showPrompt ? styles.promptOn : ''}`}
          onClick={() => setShowPrompt((v) => !v)}
          aria-pressed={showPrompt}
        >
          {showPrompt ? '✕ Hide the prompt' : '✨ Give me a prompt'}
        </button>
      )}
      {showPrompt && <p className={styles.promptText}>{PROUD_PROMPT}</p>}

      <textarea
        className={styles.textarea}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={showPrompt ? 'Today I…' : 'Big or small. It all counts here.'}
        rows={6}
        aria-label="Entry"
      />
      <p className={styles.sheetHint}>
        {editing ? `Written ${fullDate(entry.created_at)}, ${timeOf(entry.created_at)}` : 'Saved with today’s date and time.'}
      </p>
      <button className={styles.primary} onClick={save} disabled={!ok || saving}>
        {editing ? 'Save changes' : 'Keep this'}
      </button>
    </Modal>
  )
}

// ---------- Random entry sheet ----------
function RandomSheet({ entries, onClose }) {
  const pick = (exceptId) => {
    const pool = entries.length > 1 ? entries.filter((e) => e.id !== exceptId) : entries
    return pool[Math.floor(Math.random() * pool.length)]
  }
  const [entry, setEntry] = useState(() => pick(null))

  return (
    <Modal title="A moment you kept" onClose={onClose}>
      <div className={styles.memory} key={entry.id}>
        <p className={styles.memoryDate}>
          {fullDate(entry.created_at)} · {timeOf(entry.created_at)}
        </p>
        {entry.prompt && <p className={styles.memoryPrompt}>{entry.prompt}</p>}
        <p className={styles.memoryBody}>{entry.body}</p>
      </div>
      <p className={styles.sheetHint}>You did this. It still counts.</p>
      {entries.length > 1 && (
        <button className={styles.primary} onClick={() => setEntry(pick(entry.id))}>
          Show me another
        </button>
      )}
    </Modal>
  )
}

// ---------- One entry in the list ----------
function Entry({ entry, onEdit, onDelete }) {
  const [confirming, setConfirming] = useState(false)
  return (
    <article className={styles.entry}>
      <div className={styles.entryTop}>
        <span className={styles.time}>
          {timeOf(entry.created_at)}
          {entry.updated_at && <span className={styles.edited}> · edited</span>}
        </span>
        {!confirming && (
          <span className={styles.actions}>
            <button onClick={onEdit}>Edit</button>
            <button onClick={() => setConfirming(true)}>Delete</button>
          </span>
        )}
      </div>
      {entry.prompt && <p className={styles.entryPrompt}>{entry.prompt}</p>}
      <p className={styles.body}>{entry.body}</p>
      {confirming && (
        <div className={styles.confirm}>
          <span>Delete this entry? It can’t be brought back.</span>
          <span className={styles.confirmBtns}>
            <button className={styles.keep} onClick={() => setConfirming(false)}>Keep it</button>
            <button className={styles.danger} onClick={onDelete}>Delete</button>
          </span>
        </div>
      )}
    </article>
  )
}

// ---------- Page ----------
export default function Proud({ data }) {
  const [sheet, setSheet] = useState(null) // null | { mode: 'new' } | { mode: 'edit', entry } | { mode: 'random' }
  const [shown, setShown] = useState(PAGE)

  // newest first
  const entries = useMemo(
    () => [...data.proud].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)),
    [data.proud]
  )

  // group the visible entries by day, keeping newest-first order
  const groups = useMemo(() => {
    const out = []
    for (const e of entries.slice(0, shown)) {
      const last = out[out.length - 1]
      if (last && last.date === e.log_date) last.items.push(e)
      else out.push({ date: e.log_date, items: [e] })
    }
    return out
  }, [entries, shown])

  const close = () => setSheet(null)

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Things I’m proud of</h1>
        <p className={styles.sub}>A quiet place for what you did, felt, tried and survived.</p>
      </header>

      <div className={styles.cols}>
        <div className={styles.side}>
          <button className={styles.write} onClick={() => setSheet({ mode: 'new' })}>
            <span className={styles.writeIcon} aria-hidden="true">✍️</span>
            <span>
              <strong>Write an entry</strong>
              <small>{PROUD_PROMPT}</small>
            </span>
          </button>

          {entries.length > 0 && (
            <button className={styles.random} onClick={() => setSheet({ mode: 'random' })}>
              <span aria-hidden="true">🫙</span>
              <span>
                <strong>I need a little encouragement</strong>
                <small>Open a random moment from before</small>
              </span>
            </button>
          )}
        </div>

        <section className={styles.list} aria-label="Entries">
          {entries.length === 0 ? (
            <div className={styles.empty}>
              <p className={styles.emptyIcon} aria-hidden="true">🕯️</p>
              <p>Nothing here yet, and that’s okay.</p>
              <p className={styles.emptySmall}>
                Small things belong here too: getting out of bed, asking for help, saying no, resting
                without guilt, being gentle with yourself.
              </p>
            </div>
          ) : (
            groups.map((g) => (
              <div key={g.date} className={styles.day}>
                <h2 className={styles.dayTitle}>{dayTitle(g.date)}</h2>
                {g.items.map((e) => (
                  <Entry
                    key={e.id}
                    entry={e}
                    onEdit={() => setSheet({ mode: 'edit', entry: e })}
                    onDelete={() => data.removeProud(e.id)}
                  />
                ))}
              </div>
            ))
          )}
          {entries.length > shown && (
            <button className={styles.more} onClick={() => setShown((n) => n + PAGE)}>
              Show older entries
            </button>
          )}
        </section>
      </div>

      {sheet?.mode === 'new' && <EntrySheet onSave={(body, prompt) => data.addProud(body, prompt)} onClose={close} />}
      {sheet?.mode === 'edit' && (
        <EntrySheet entry={sheet.entry} onSave={(body) => data.updateProud(sheet.entry.id, body)} onClose={close} />
      )}
      {sheet?.mode === 'random' && <RandomSheet entries={entries} onClose={close} />}
    </div>
  )
}
