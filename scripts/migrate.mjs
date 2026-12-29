// Brings the database up to date. Every file in db/migrations runs once, in order,
// and is remembered in schema_migrations. Runs before each build.
import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import pg from 'pg'

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL
if (!url) {
  console.log('No database is connected, so there is nothing to migrate.')
  process.exit(0)
}
const dir = new URL('../db/migrations/', import.meta.url)
const connect = async () => {
  for (let n = 1; ; n++) {
    const c = new pg.Client({ connectionString: url, connectionTimeoutMillis: 10000 })
    try {
      await c.connect()
      return c
    } catch (e) {
      await c.end().catch(() => {})
      if (n >= 5) throw e
      await new Promise((r) => setTimeout(r, Math.random() * 500 * 2 ** n))
    }
  }
}
const db = await connect()
try {
  // Two builds at once wait for each other.
  await db.query('select pg_advisory_lock(744744)')
  await db.query('create table if not exists schema_migrations (name text primary key, checksum text not null, applied_at timestamptz not null default now())')
  const done = new Map((await db.query('select name, checksum from schema_migrations')).rows.map((r) => [r.name, r.checksum]))
  for (const name of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
    const text = await readFile(new URL(name, dir), 'utf8')
    const checksum = createHash('sha256').update(text).digest('hex')
    if (done.has(name)) {
      if (done.get(name) !== checksum) throw new Error(`${name} was changed after it ran. Add a new file instead.`)
      continue
    }
    await db.query('begin')
    try {
      await db.query(text)
      await db.query('insert into schema_migrations (name, checksum) values ($1, $2)', [name, checksum])
      await db.query('commit')
      console.log(`Applied ${name}`)
    } catch (e) {
      await db.query('rollback')
      throw new Error(`${name}: ${e.message}`)
    }
  }
  console.log('The database is up to date.')
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
} finally {
  await db.end()
}
