import { retry } from './retry'

class Trouble extends Error {
  constructor(
    readonly off: boolean,
    readonly wait: number,
  ) {
    super('The server is busy')
  }
}
export interface Answer {
  ok: boolean
  status: number
  error?: string
  wrong?: Record<string, string>
}

/** Sends JSON. A lost connection or a busy server gets a few more tries, each after a longer pause. */
export async function post(url: string, data: unknown, tries = 4): Promise<Answer> {
  const body = JSON.stringify(data)
  return retry(
    async () => {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal: AbortSignal.timeout?.(12_000) })
      const a = await r.json().catch(() => ({}))
      if (r.status >= 500) throw new Trouble(!!a.off, Number(r.headers.get('retry-after')) * 1000 || 0)
      return { ...a, ok: r.ok, status: r.status }
    },
    { tries, base: 300, max: 6000, when: (e) => !(e instanceof Trouble && e.off), asked: (e) => (e instanceof Trouble && e.wait) || undefined },
  )
}

/** A random number for one registration, also on phones too old for crypto.randomUUID. */
export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 15) | 64
  b[8] = (b[8] & 63) | 128
  return [...b].map((v, i) => (i === 4 || i === 6 || i === 8 || i === 10 ? '-' : '') + v.toString(16).padStart(2, '0')).join('')
}
