import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { json, ours } from './guard'

/**
 * The staff section. Its address, ID and password live in the project's settings
 * (STAFF_KEY, STAFF_USER, STAFF_PASSWORD_HASH, SESSION_SECRET), never in the code.
 */
const COOKIE = '__Host-staff'
const HOURS = 12
const env = () => {
  const { STAFF_KEY: key, STAFF_USER: user, STAFF_PASSWORD_HASH: hash, SESSION_SECRET: secret } = process.env
  return key && user && hash && secret ? { key, user, hash, secret } : null
}
const sign = (text: string) => {
  const e = env()!
  // The password is part of the signature: a new password signs everyone out.
  return createHmac('sha256', e.secret).update(`${text}|${e.hash}`).digest('base64url')
}
const same = (a: string, b: string) => {
  const h = (v: string) => createHmac('sha256', 'compare').update(v).digest()
  return timingSafeEqual(h(a), h(b))
}

export const rightKey = (key: unknown) => {
  const e = env()
  return !!e && typeof key === 'string' && same(key, e.key)
}

/** The stored form is `salt.hash`, made by scripts/password.mjs. */
export async function rightPassword(user: string, password: string) {
  const e = env()
  if (!e) return false
  const [salt, hash] = e.hash.split('.')
  const want = Buffer.from(hash ?? '', 'base64url')
  const got = await new Promise<Buffer>((ok, no) => scrypt(password.normalize('NFKC'), Buffer.from(salt, 'base64url'), 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (err, v) => (err ? no(err) : ok(v))))
  const good = want.length === got.length && timingSafeEqual(want, got)
  return same(user.trim().toLowerCase(), e.user.toLowerCase()) && good
}

export async function open() {
  const id = `${Date.now() + HOURS * 3600_000}.${randomBytes(18).toString('base64url')}`
  ;(await cookies()).set(COOKIE, `${id}.${sign(`session:${id}`)}`, { httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: HOURS * 3600 })
}
export const close = async () => void (await cookies()).set(COOKIE, '', { httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: 0 })

/** The session's CSRF token, or null when nobody is signed in. */
export async function session() {
  if (!env()) return null
  const [until, nonce, mark] = ((await cookies()).get(COOKIE)?.value ?? '').split('.')
  if (!mark || Number(until) < Date.now() || !same(mark, sign(`session:${until}.${nonce}`))) return null
  return sign(`csrf:${until}.${nonce}`)
}

/** Lets a staff request through, or answers it. Changes also need the token from the page. */
export async function staff(req: Request): Promise<Response | null> {
  const token = await session()
  if (!token) return json({ error: 'Please sign in again.' }, 401)
  const reading = req.method === 'GET' && !req.headers.get('sec-fetch-site')
  if ((!reading && !ours(req)) || (req.method !== 'GET' && !same(req.headers.get('x-csrf') ?? '', token))) return json({ error: 'This request did not come from the staff page.' }, 403)
  return null
}
