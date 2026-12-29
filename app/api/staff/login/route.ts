import { allow, body, json, ours } from '@/lib/server/guard'
import { open, rightKey, rightPassword } from '@/lib/server/staff'

export async function POST(req: Request) {
  const b = ours(req) ? await body(req, 2000) : null
  // Without the section's own address nobody gets to try a password.
  if (!b || !rightKey(b.key)) return json({ error: 'Not found' }, 404)
  const tries = await allow(req, 'login', 8, 900).catch(() => true)
  if (!tries) return json({ error: 'Too many tries. Please wait 15 minutes.' }, 429, { 'Retry-After': '900' })
  if (!(await rightPassword(String(b.user ?? '').slice(0, 100), String(b.password ?? '').slice(0, 200)))) return json({ error: 'That ID or password is not right.' }, 401)
  await open()
  return json({ ok: true })
}
