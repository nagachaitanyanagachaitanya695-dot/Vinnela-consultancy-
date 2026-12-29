import { SUBJECTS } from '@/lib/content'
import { connected, write } from '@/lib/server/db'
import { allow, body, json, ours } from '@/lib/server/guard'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max) : '')

/** A teacher or a school registers. The id comes from the form, so a repeated try is never stored twice. */
export async function POST(req: Request) {
  if (!ours(req)) return json({ error: 'Please send the form from the Vineela website.' }, 403)
  if (!connected()) return json({ off: true }, 503)
  const b = await body(req)
  if (!b) return json({ error: 'That did not look like the form. Please try again.' }, 400)
  // People do not see this field. Programs that fill in everything do.
  if (b.website) return json({ ok: true })

  const id = String(b.id ?? '')
  const kind = b.kind === 'school' ? 'school' : 'teacher'
  const name = text(b.name, 120)
  const email = text(b.email, 160).toLowerCase()
  const phone = text(b.phone, 24).replace(/[^\d+ ]/g, '')
  const subject = text(b.subject, 120)
  const school = text(b.school, 160)
  const wrong: Record<string, string> = {}
  if (!name) wrong.name = 'Please write your name.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) wrong.email = 'Please check the email address.'
  if (kind === 'teacher' && phone.replace(/\D/g, '').length < 8) wrong.phone = 'Please check the phone number.'
  if (!subject) wrong.subject = kind === 'teacher' ? `Please write your subject, for example ${SUBJECTS[0]}.` : 'Please write the role you need.'
  if (kind === 'school' && !school) wrong.school = 'Please write the name of your school.'
  if (Object.keys(wrong).length || !UUID.test(id)) return json({ error: 'Please check the form.', wrong }, 422)

  try {
    // Many people in India share one mobile address, so the limit is generous.
    if (!(await allow(req, 'register', 30, 600))) return json({ error: 'Too many tries from this network. Please wait ten minutes, or write on WhatsApp.' }, 429, { 'Retry-After': '600' })
    await write(`insert into entries (id, kind, name, email, phone, subject, school, applying) values ($1, $2, $3, $4, $5, $6, $7, $8) on conflict (id) do nothing`, [id, kind, name, email, phone, subject, school, text(b.applying, 200)])
    return json({ ok: true })
  } catch (e) {
    console.error('register', (e as { code?: string }).code ?? (e as Error).message)
    return json({ error: 'We could not save that just now.' }, 503, { 'Retry-After': '2' })
  }
}
