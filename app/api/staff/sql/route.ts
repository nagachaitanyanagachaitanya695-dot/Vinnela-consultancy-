import { connected, look } from '@/lib/server/db'
import { body, json } from '@/lib/server/guard'
import { staff } from '@/lib/server/staff'

/** The SQL box. It can read everything and change nothing. */
export async function POST(req: Request) {
  const no = await staff(req)
  if (no) return no
  if (!connected()) return json({ error: 'No database is connected yet.' }, 503)
  const text = String((await body(req, 20_000))?.text ?? '').trim().replace(/;\s*$/, '')
  if (!/^(select|with|table|values|explain|show)\b/i.test(text)) return json({ error: 'This box only reads. Start with select, for example: select * from entries limit 20' }, 422)
  try {
    return json(await look(text))
  } catch (e) {
    return json({ error: (e as Error).message }, 422)
  }
}
