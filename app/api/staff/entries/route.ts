import { connected, read } from '@/lib/server/db'
import { list } from '@/lib/server/entries'
import { json } from '@/lib/server/guard'
import { staff } from '@/lib/server/staff'

const PAGE = 100

export async function GET(req: Request) {
  const no = await staff(req)
  if (no) return no
  if (!connected()) return json({ off: true, rows: [], next: null })
  const url = new URL(req.url)
  const [rows, counts] = await Promise.all([
    list(url, PAGE + 1),
    url.searchParams.has('after') ? null : read<{ kind: string; status: string; n: number }>('select kind, status, count(*)::int as n from entries group by kind, status'),
  ])
  const more = rows.length > PAGE
  const page = rows.slice(0, PAGE)
  const last = page.at(-1)
  return json({ rows: page.map(({ at: _, ...r }) => r), next: more && last ? `${last.at}|${last.id}` : null, counts })
}
