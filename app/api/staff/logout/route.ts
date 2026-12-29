import { json } from '@/lib/server/guard'
import { close, staff } from '@/lib/server/staff'

export async function POST(req: Request) {
  const no = await staff(req)
  if (no) return no
  await close()
  return json({ ok: true })
}
