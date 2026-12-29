import type { Entry } from '@/lib/entry'
import { connected } from '@/lib/server/db'
import { list } from '@/lib/server/entries'
import { json } from '@/lib/server/guard'
import { staff } from '@/lib/server/staff'

const COLUMNS: (keyof Entry)[] = ['created_at', 'kind', 'status', 'name', 'email', 'phone', 'subject', 'school', 'applying']
/** Spreadsheets run text that starts like a formula, so that text gets a quote mark first. */
const cell = (v: unknown) => {
  const t = v instanceof Date ? v.toISOString() : String(v ?? '')
  return `"${(/^[=+\-@\t\r]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`
}

/** The list on screen as a file for Excel or Google Sheets. */
export async function GET(req: Request) {
  const no = await staff(req)
  if (no) return no
  if (!connected()) return json({ error: 'No database is connected yet.' }, 503)
  const rows = await list(new URL(req.url), 20_000)
  const text = `\ufeff${[COLUMNS.join(','), ...rows.map((r) => COLUMNS.map((c) => cell(r[c])).join(','))].join('\r\n')}`
  return new Response(text, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="vineela-entries.csv"', 'Cache-Control': 'no-store' } })
}
