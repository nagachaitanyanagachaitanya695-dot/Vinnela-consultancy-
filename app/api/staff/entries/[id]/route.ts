import { STATUSES, type Status } from '@/lib/entry'
import { write } from '@/lib/server/db'
import { body, json } from '@/lib/server/guard'
import { staff } from '@/lib/server/staff'

type Context = { params: Promise<{ id: string }> }
const UUID = /^[0-9a-f-]{36}$/i

export async function PATCH(req: Request, { params }: Context) {
  const no = await staff(req)
  if (no) return no
  const { id } = await params
  const status = (await body(req))?.status as Status
  if (!UUID.test(id) || !STATUSES.includes(status)) return json({ error: 'Unknown status.' }, 422)
  const rows = await write('update entries set status = $2, updated_at = now() where id = $1 returning id', [id, status])
  return rows.length ? json({ ok: true }) : json({ error: 'That entry is gone.' }, 404)
}

export async function DELETE(req: Request, { params }: Context) {
  const no = await staff(req)
  if (no) return no
  const { id } = await params
  if (!UUID.test(id)) return json({ error: 'Unknown entry.' }, 422)
  await write('delete from entries where id = $1', [id])
  return json({ ok: true })
}
