import { connected, read, write } from '@/lib/server/db'
import { json } from '@/lib/server/guard'

let last: { at: number; database: string } | null = null

/** For the uptime check. Asks the database at most every ten seconds, however often it is called. */
export async function GET() {
  if (!last || Date.now() - last.at > 10_000) {
    let database = 'off'
    if (connected())
      try {
        await write('select 1 as ok')
        await read('select 1 as ok')
        database = 'ok'
      } catch {
        database = 'down'
      }
    last = { at: Date.now(), database }
  }
  return json({ site: 'ok', database: last.database }, last.database === 'down' ? 503 : 200)
}
