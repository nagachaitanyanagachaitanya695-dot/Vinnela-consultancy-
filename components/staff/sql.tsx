'use client'
import { useState } from 'react'

const TRY: [string, string][] = [
  ['Newest 20 people', 'select created_at, kind, name, phone, email, subject, status\nfrom entries\norder by created_at desc\nlimit 20'],
  ['Teachers by subject', "select subject, count(*) as teachers\nfrom entries\nwhere kind = 'teacher'\ngroup by subject\norder by teachers desc"],
  ['Registrations per day', "select date(created_at at time zone 'Asia/Kolkata') as day, count(*) as people\nfrom entries\ngroup by day\norder by day desc"],
  ['Database changes so far', 'select name, applied_at\nfrom schema_migrations\norder by name'],
]
interface Result {
  columns: string[]
  rows: unknown[][]
  count: number
}
const show = (v: unknown) => (v === null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v))

/** Ask the database anything. Nothing written here can change or delete data. */
export function Sql({ call }: { call: (url: string, init?: RequestInit) => Promise<Result> }) {
  const [text, setText] = useState(TRY[0][1])
  const [out, setOut] = useState<Result | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const run = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      setOut(await call('/api/staff/sql', { method: 'POST', body: JSON.stringify({ text }) }))
    } catch (e) {
      setOut(null)
      setError((e as Error).message)
    }
    setBusy(false)
  }
  return (
    <section className="sql">
      <label htmlFor="sql">Ask the database</label>
      <textarea id="sql" rows={7} spellCheck={false} autoCapitalize="none" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && run()} />
      <p className="dim">This box only reads. To change a status or delete someone, use the People list.</p>
      <div className="tries">
        <button type="button" className="go" onClick={run} aria-disabled={busy || undefined}>
          {busy ? 'Running' : 'Run'}
        </button>
        {TRY.map(([name, q]) => (
          <button type="button" className="ghost" key={name} onClick={() => setText(q)}>
            {name}
          </button>
        ))}
      </div>
      <p className="bad" role="alert">
        {error}
      </p>
      {out && (
        <>
          <p role="status">
            {out.count === 1 ? '1 row' : `${out.count.toLocaleString('en-IN')} rows`}
            {out.count > out.rows.length && `, the first ${out.rows.length} are shown`}
          </p>
          <div className="sheet" tabIndex={0} role="region" aria-label="Result">
            <table>
              <thead>
                <tr>
                  {out.columns.map((c, i) => (
                    <th key={i} scope="col">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {out.rows.map((r, i) => (
                  <tr key={i}>
                    {r.map((v, j) => (
                      <td key={j}>{show(v)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}
