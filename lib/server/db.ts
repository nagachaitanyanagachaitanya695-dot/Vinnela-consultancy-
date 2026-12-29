import { attachDatabasePool } from '@vercel/functions'
import { Pool, type PoolClient, type QueryResultRow } from 'pg'
import { retry } from '@/lib/retry'

/**
 * Postgres. DATABASE_URL is the pooled address, so thousands of visitors share a
 * few connections. DATABASE_URL_READ, when set, is a read replica for the lists.
 */
export const connected = () => !!process.env.DATABASE_URL

const pools: Partial<Record<'write' | 'read', Pool>> = {}
function pool(kind: 'write' | 'read') {
  const own = kind === 'read' ? process.env.DATABASE_URL_READ : undefined
  const url = own || process.env.DATABASE_URL
  if (!url) throw new Error('No database is connected')
  const k = own ? 'read' : 'write'
  let p = pools[k]
  if (!p) {
    p = new Pool({ connectionString: url, max: 8, idleTimeoutMillis: 5000, connectionTimeoutMillis: 4000, query_timeout: 8000, maxLifetimeSeconds: 600 })
    // A sleeping connection that breaks is replaced on the next query.
    p.on('error', () => {})
    attachDatabasePool(p)
    pools[k] = p
  }
  return p
}

const PASSING = new Set(['57P01', '57P02', '57P03', '53300', '40001', '40P01', 'ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'EPIPE', 'EAI_AGAIN'])
/** Trouble that goes away by itself: a restart, a full pool, a lost connection. */
export function passing(e: unknown) {
  const { code, message = '' } = (e ?? {}) as { code?: string; message?: string }
  return (!!code && (PASSING.has(code) || code.startsWith('08'))) || /terminated|timeout exceeded when trying to connect/i.test(message)
}

/** Everything sent here must be safe to run twice. */
export async function write<T extends QueryResultRow>(text: string, values: unknown[] = []) {
  return (await retry(() => pool('write').query<T>(text, values), { tries: 3, base: 80, max: 800, when: passing })).rows
}

/** Reads from the replica, and from the main database while the replica is away. */
export async function read<T extends QueryResultRow>(text: string, values: unknown[] = []) {
  if (process.env.DATABASE_URL_READ)
    try {
      return (await pool('read').query<T>(text, values)).rows
    } catch (e) {
      if (!passing(e)) throw e
    }
  return write<T>(text, values)
}

/** One statement from the staff box, in a transaction that cannot change anything and is always rolled back. */
export async function look(text: string, limit = 500) {
  const c: PoolClient = await pool('read').connect()
  let broken: Error | undefined
  try {
    await c.query('begin transaction read only')
    await c.query("set local statement_timeout = '5s'")
    // The extended protocol accepts a single statement only.
    const r = await c.query({ text, values: [], rowMode: 'array', queryMode: 'extended' } as never)
    const { fields, rows, rowCount } = r as unknown as { fields: { name: string }[]; rows: unknown[][]; rowCount: number }
    return { columns: fields.map((f) => f.name), rows: rows.slice(0, limit), count: rowCount ?? rows.length }
  } finally {
    await c.query('rollback').catch((e: Error) => (broken = e))
    c.release(broken)
  }
}
