import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase, fetchAll } from '../lib/supabase'
import { DEFAULT_ITEMS } from '../lib/care/routine'
import { dayOf } from '../lib/care/sleep'

// Care data lives in Lumi & Mimi's own tables (routine_items, day_entries, sleep_chunks),
// so both apps read and write the same records and stay in sync.
// If those tables don't exist in this Supabase project yet, `missing` is true and
// the Care page shows how to add them (supabase/add-v7.sql).

const emptyDay = { energy: null, mood: null, done: [], no_sleep: false }

const isMissingTable = (e) =>
  e && (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|could not find the table/i.test(e.message || ''))

export function useCare({ session, onError } = {}) {
  const uid = session?.user?.id ?? null
  const [items, setItems] = useState([])
  const [days, setDays] = useState({})
  const [sleep, setSleep] = useState([])
  const [loading, setLoading] = useState(true)
  const [missing, setMissing] = useState(false)
  const userId = useRef(null)
  const daysRef = useRef(days)
  daysRef.current = days
  const itemsRef = useRef(items)
  itemsRef.current = items
  const errRef = useRef(onError)
  errRef.current = onError
  const fail = useCallback((e) => (errRef.current ? errRef.current(e) : console.error(e)), [])

  const load = useCallback(async () => {
    if (!uid) return
    setLoading(true)
    try {
      userId.current = uid
      const [it, dy, sl] = await Promise.all([
        fetchAll('routine_items', 'position'),
        fetchAll('day_entries', 'day'),
        fetchAll('sleep_chunks', 'start_at')
      ])
      let list = it
      // Fresh account: start with the same list Lumi & Mimi starts with
      if (list.length === 0 && userId.current) {
        list = DEFAULT_ITEMS.map((x, i) => ({ ...x, id: crypto.randomUUID(), position: i, archived: false }))
        const { error } = await supabase.from('routine_items').insert(list.map((x) => ({ ...x, user_id: userId.current })))
        if (error) fail(error)
      }
      const map = {}
      for (const d of dy) map[d.day] = { energy: d.energy, mood: d.mood, done: d.done || [], no_sleep: Boolean(d.no_sleep) }
      setItems(list.map(({ id, name, emoji, level, position, archived }) => ({ id, name, emoji, level, position, archived })))
      setDays(map)
      setSleep(sl.map((s) => ({ id: s.id, start: s.start_at, end: s.end_at })))
      setMissing(false)
    } catch (e) {
      if (isMissingTable(e)) setMissing(true)
      else fail(e)
    } finally {
      setLoading(false)
    }
  }, [fail, uid])

  useEffect(() => {
    load()
  }, [load])

  // ---------- days ----------
  const getDay = useCallback((key) => ({ ...emptyDay, ...daysRef.current[key] }), [])

  const updateDay = useCallback(
    async (key, patch) => {
      const prev = daysRef.current[key]
      const next = { ...emptyDay, ...prev, ...patch }
      setDays((d) => ({ ...d, [key]: next }))
      const { error } = await supabase.from('day_entries').upsert(
        { user_id: userId.current, day: key, ...next, updated_at: new Date().toISOString() },
        { onConflict: 'user_id,day' }
      )
      if (error) {
        setDays((d) => {
          const copy = { ...d }
          if (prev) copy[key] = prev
          else delete copy[key]
          return copy
        })
        fail(error)
      }
    },
    [fail]
  )

  // returns true when it became done
  const toggleDone = useCallback(
    (key, itemId) => {
      const day = getDay(key)
      const isDone = day.done.includes(itemId)
      updateDay(key, { done: isDone ? day.done.filter((id) => id !== itemId) : [...day.done, itemId] })
      return !isDone
    },
    [getDay, updateDay]
  )

  const setNoSleep = useCallback((key, value) => updateDay(key, { no_sleep: value }), [updateDay])

  // ---------- sleep ----------
  const addSleep = useCallback(
    async (start, end) => {
      const chunk = { id: crypto.randomUUID(), start: new Date(start).toISOString(), end: new Date(end).toISOString() }
      setSleep((s) => [...s, chunk])
      const { error } = await supabase
        .from('sleep_chunks')
        .insert({ id: chunk.id, user_id: userId.current, start_at: chunk.start, end_at: chunk.end })
      if (error) {
        setSleep((s) => s.filter((c) => c.id !== chunk.id))
        fail(error)
        return
      }
      // logging sleep for a day marked "no sleep" removes that mark
      const woke = dayOf(chunk.end)
      if (daysRef.current[woke]?.no_sleep) updateDay(woke, { no_sleep: false })
    },
    [fail, updateDay]
  )

  const deleteSleep = useCallback(
    async (id) => {
      let removed
      setSleep((s) => {
        removed = s.find((c) => c.id === id)
        return s.filter((c) => c.id !== id)
      })
      const { error } = await supabase.from('sleep_chunks').delete().eq('id', id)
      if (error) {
        if (removed) setSleep((s) => [...s, removed])
        fail(error)
      }
    },
    [fail]
  )

  // ---------- care list ----------
  const saveItem = useCallback(
    async (item) => {
      setItems((list) => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]))
      const { error } = await supabase.from('routine_items').upsert({ ...item, user_id: userId.current })
      if (error) fail(error)
    },
    [fail]
  )

  const addItem = useCallback(
    (name, emoji, level) => {
      const maxPos = Math.max(0, ...itemsRef.current.map((x) => x.position))
      saveItem({ id: crypto.randomUUID(), name, emoji: emoji || '✨', level, position: maxPos + 1, archived: false })
    },
    [saveItem]
  )

  // removing keeps the item's history (milestones never go down)
  const removeItem = useCallback(
    (id) => {
      const item = itemsRef.current.find((x) => x.id === id)
      if (item) saveItem({ ...item, archived: true })
    },
    [saveItem]
  )

  const moveItem = useCallback(
    (id, direction) => {
      const item = itemsRef.current.find((x) => x.id === id)
      const siblings = itemsRef.current
        .filter((x) => !x.archived && x.level === item.level)
        .sort((a, b) => a.position - b.position)
      const i = siblings.findIndex((x) => x.id === id)
      const other = siblings[i + direction]
      if (!other) return
      saveItem({ ...item, position: other.position })
      saveItem({ ...other, position: item.position })
    },
    [saveItem]
  )

  const activeItems = items
    .filter((x) => !x.archived)
    .sort((a, b) => a.level - b.level || a.position - b.position)

  return {
    loading,
    missing,
    reload: load,
    items,
    activeItems,
    days,
    sleep,
    getDay,
    updateDay,
    toggleDone,
    setNoSleep,
    addSleep,
    deleteSleep,
    addItem,
    removeItem,
    moveItem
  }
}
