import { STATUSES, type Entry, type Status } from '@/lib/entry'
import { read } from './db'

/** Newest first. `after` is the last entry already shown, which stays quick however long the list gets. */
export async function list(url: URL, most: number) {
  const q = url.searchParams
  const where: string[] = []
  const v: unknown[] = []
  const add = (sql: string, ...x: unknown[]) => where.push(sql.replace(/\?/g, () => `$${v.push(x.shift())}`))
  if (q.get('kind') === 'teacher' || q.get('kind') === 'school') add('kind = ?', q.get('kind'))
  if (STATUSES.includes(q.get('status') as Status)) add('status = ?', q.get('status'))
  for (const w of (q.get('q') ?? '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5)) add('words like ?', `%${w.slice(0, 40).replace(/[\\%_]/g, '\\$&')}%`)
  const [at, id] = (q.get('after') ?? '').split('|')
  if (id && !Number.isNaN(Date.parse(at)) && /^[0-9a-f-]{36}$/i.test(id)) add('(created_at, id) < (?::timestamptz, ?::uuid)', at, id)
  v.push(most)
  // Microseconds are kept in the text, so no entry is skipped between two pages.
  return read<Entry & { at: string }>(
    `select id, kind, name, email, phone, subject, school, applying, status, created_at, to_char(created_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as at
     from entries ${where.length ? `where ${where.join(' and ')}` : ''} order by created_at desc, id desc limit $${v.length}`,
    v,
  )
}
