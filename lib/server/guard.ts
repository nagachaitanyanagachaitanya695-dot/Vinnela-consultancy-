import { createHmac } from 'node:crypto'
import { connected, write } from './db'

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } })

/**
 * Stops other websites from sending requests in a visitor's name. Browsers say
 * where a request comes from, and a page elsewhere cannot fake it.
 */
export function ours(req: Request) {
  const site = req.headers.get('sec-fetch-site')
  if (site && site !== 'same-origin') return false
  const origin = req.headers.get('origin')
  if (!origin) return site === 'same-origin'
  try {
    return new URL(origin).host === (req.headers.get('x-forwarded-host') ?? req.headers.get('host'))
  } catch {
    return false
  }
}

/** Reads a small JSON body and nothing else. */
export async function body(req: Request, max = 8000): Promise<Record<string, unknown> | null> {
  if (!req.headers.get('content-type')?.startsWith('application/json') || Number(req.headers.get('content-length') ?? 0) > max) return null
  const t = await req.text()
  if (t.length > max) return null
  try {
    const v = JSON.parse(t)
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null
  } catch {
    return null
  }
}

const near = new Map<string, { n: number; until: number }>()
/** Counts a visitor's requests. Only a scrambled form of the address is kept, for the length of the window. */
export async function allow(req: Request, what: string, max: number, seconds: number) {
  const ip = req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local'
  const key = `${what}:${createHmac('sha256', process.env.SESSION_SECRET || process.env.DATABASE_URL || 'local').update(ip).digest('base64url').slice(0, 22)}`
  const now = Date.now()
  // Each server also counts by itself, which spares the database during a flood.
  const m = near.get(key)
  const n = m && m.until > now ? { n: m.n + 1, until: m.until } : { n: 1, until: now + seconds * 1000 }
  if (near.size > 5000) for (const [k, v] of near) if (v.until < now || near.size > 8000) near.delete(k)
  near.set(key, n)
  if (n.n > max) return false
  if (!connected()) return true
  const [row] = await write<{ hits: number }>(
    `insert into limits (key, hits, until) values ($1, 1, now() + $2 * interval '1 second')
     on conflict (key) do update set hits = case when limits.until < now() then 1 else limits.hits + 1 end,
       until = case when limits.until < now() then excluded.until else limits.until end
     returning hits`,
    [key, seconds],
  )
  if (Math.random() < 0.01) await write(`delete from limits where until < now()`).catch(() => {})
  return row.hits <= max
}
