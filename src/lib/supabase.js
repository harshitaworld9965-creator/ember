import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !key) {
  console.error('Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY — copy .env.example to .env')
}

// Placeholder values keep the app from crashing; sign-in will just fail until .env is set.
export const supabase = createClient(url || 'http://localhost:54321', key || 'missing-key')

// Supabase returns max 1000 rows per request, so page through everything.
export async function fetchAll(table, orderBy) {
  const pageSize = 1000
  let from = 0
  let rows = []
  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .order(orderBy, { ascending: true })
      .range(from, from + pageSize - 1)
    if (error) throw error
    rows = rows.concat(data)
    if (data.length < pageSize) break
    from += pageSize
  }
  return rows
}
