'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { STATUSES, type Entry, type Status } from '@/lib/entry'
import { Windowed } from '../windowed'
import { Sql } from './sql'

interface Count {
  kind: Entry['kind']
  status: Status
  n: number
}
const NAMES: Record<Status, string> = { new: 'New', contacted: 'Contacted', placed: 'Placed', closed: 'Closed' }
const when = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })
/** Indian numbers are often written without the country code. */
const full = (phone: string) => {
  const d = phone.replace(/\D/g, '').replace(/^0+/, '')
  return d.length === 10 ? `91${d}` : d
}

/** The staff section. `token` proves to the server that a change comes from this page. */
export function Desk({ token, on }: { token: string; on: boolean }) {
  const [tab, setTab] = useState<'people' | 'sql'>('people')
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('')
  const [status, setStatus] = useState('')
  const [rows, setRows] = useState<Entry[]>([])
  const [next, setNext] = useState<string | null>(null)
  const [counts, setCounts] = useState<Count[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [note, setNote] = useState('')
  const [wide, setWide] = useState(true)
  const busy = useRef(false)

  const call = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const r = await fetch(url, { ...init, headers: { ...(init.body ? { 'Content-Type': 'application/json' } : {}), 'X-CSRF': token } })
      if (r.status === 401) location.reload()
      const a = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(a.error ?? 'The server did not answer. Please try again.')
      return a
    },
    [token],
  )
  const filter = new URLSearchParams(Object.entries({ q: q.trim(), kind, status }).filter(([, v]) => v)).toString()

  useEffect(() => {
    const m = matchMedia('(min-width: 62rem)')
    const f = () => setWide(m.matches)
    f()
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])

  const load = useCallback(
    (signal?: AbortSignal) =>
      call(`/api/staff/entries?${filter}`, { signal }).then(
        (a) => {
          setRows(a.rows)
          setNext(a.next)
          if (a.counts) setCounts(a.counts)
          setState('ready')
          setNote('')
        },
        (e: Error) => {
          if (signal?.aborted) return
          setState('failed')
          setNote(e.message)
        },
      ),
    [call, filter],
  )
  useEffect(() => {
    if (!on) return
    const c = new AbortController()
    setState('loading')
    const t = setTimeout(() => load(c.signal), 220)
    return () => {
      clearTimeout(t)
      c.abort()
    }
  }, [load, on])

  const more = () => {
    if (!next || busy.current) return
    busy.current = true
    const asked = filter
    call(`/api/staff/entries?${filter}&after=${encodeURIComponent(next)}`)
      .then((a) => {
        if (asked !== filterNow.current) return
        setRows((r) => [...r, ...a.rows])
        setNext(a.next)
      })
      .catch((e: Error) => setNote(e.message))
      .finally(() => (busy.current = false))
  }
  const filterNow = useRef(filter)
  filterNow.current = filter

  const mark = async (x: Entry, to: Status) => {
    const swap = (s: Status) => setRows((r) => r.map((y) => (y.id === x.id ? { ...y, status: s } : y)))
    const move = (from: Status, into: Status) =>
      setCounts((c) => {
        const out = c.map((y) => (y.kind !== x.kind ? y : y.status === from ? { ...y, n: y.n - 1 } : y.status === into ? { ...y, n: y.n + 1 } : y))
        return out.some((y) => y.kind === x.kind && y.status === into) ? out : [...out, { kind: x.kind, status: into, n: 1 }]
      })
    swap(to)
    move(x.status, to)
    try {
      await call(`/api/staff/entries/${x.id}`, { method: 'PATCH', body: JSON.stringify({ status: to }) })
      setNote('')
    } catch (e) {
      swap(x.status)
      move(to, x.status)
      setNote((e as Error).message)
    }
  }
  const remove = async (x: Entry) => {
    if (!confirm(`Delete ${x.name} for good? This cannot be undone.`)) return
    try {
      await call(`/api/staff/entries/${x.id}`, { method: 'DELETE' })
      setRows((r) => r.filter((y) => y.id !== x.id))
      setCounts((c) => c.map((y) => (y.kind === x.kind && y.status === x.status ? { ...y, n: y.n - 1 } : y)))
      setNote('')
    } catch (e) {
      setNote((e as Error).message)
    }
  }
  const leave = () => call('/api/staff/logout', { method: 'POST' }).then(() => location.reload(), (e: Error) => setNote(e.message))
  const total = (f: (c: Count) => boolean) => counts.filter(f).reduce((s, c) => s + c.n, 0).toLocaleString('en-IN')

  return (
    <main className="staff">
      <header className="top">
        <h1>Vineela staff</h1>
        <nav aria-label="Staff section">
          <button type="button" aria-pressed={tab === 'people'} onClick={() => setTab('people')}>
            People
          </button>
          <button type="button" aria-pressed={tab === 'sql'} onClick={() => setTab('sql')}>
            SQL
          </button>
        </nav>
        <button type="button" className="ghost" onClick={leave}>
          Sign out
        </button>
      </header>
      {!on ? (
        <section className="empty">
          <h2>No database is connected yet</h2>
          <p>Until there is one, the forms on the website write an email to you, as before. To connect one:</p>
          <ol>
            <li>Open the vineela project on Vercel and choose Storage.</li>
            <li>Choose Create database, then Neon, and connect it to this project.</li>
            <li>Deploy the website once more. The tables are made by themselves.</li>
          </ol>
        </section>
      ) : tab === 'sql' ? (
        <Sql call={call} />
      ) : (
        <>
          <p className="sum">
            <b>{total((c) => c.status === 'new')}</b> waiting for an answer. <b>{total((c) => c.kind === 'teacher')}</b> teachers and <b>{total((c) => c.kind === 'school')}</b> schools in all.
          </p>
          <div className="tools" role="search">
            <div>
              <label htmlFor="q">Search</label>
              <input id="q" type="search" placeholder="Name, phone, email, subject or school" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <div>
              <label htmlFor="kind">Who</label>
              <select id="kind" value={kind} onChange={(e) => setKind(e.target.value)}>
                <option value="">Everyone</option>
                <option value="teacher">Teachers</option>
                <option value="school">Schools</option>
              </select>
            </div>
            <div>
              <label htmlFor="status">Status</label>
              <select id="status" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">Any status</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {NAMES[s]}
                  </option>
                ))}
              </select>
            </div>
            <a className="ghost" href={`/api/staff/export?${filter}`} download>
              Download for Excel
            </a>
          </div>
          <p className="bad" role="alert">
            {note}
          </p>
          {state === 'failed' ? (
            <button type="button" className="go" onClick={() => load()}>
              Try again
            </button>
          ) : rows.length ? (
            <Windowed items={rows} row={wide ? 92 : 236} label="People who registered" near={more}>
              {(x) => (
                <article className="person" data-status={x.status}>
                  <div className="who">
                    <h2>{x.name}</h2>
                    <p>
                      {x.kind === 'teacher' ? 'Teacher' : x.school}, {when.format(new Date(x.created_at))}
                    </p>
                  </div>
                  <div className="what">
                    <p>{x.subject}</p>
                    {x.applying && <p className="dim">Applied for {x.applying}</p>}
                  </div>
                  <div className="reach">
                    <a href={`mailto:${x.email}`}>{x.email}</a>
                    {x.phone && (
                      <span>
                        <a href={`tel:+${full(x.phone)}`}>{x.phone}</a>
                        <a href={`https://wa.me/${full(x.phone)}`} target="_blank" rel="noopener noreferrer">
                          WhatsApp
                        </a>
                      </span>
                    )}
                  </div>
                  <div className="do">
                    <select aria-label={`Status of ${x.name}`} value={x.status} onChange={(e) => mark(x, e.target.value as Status)}>
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {NAMES[s]}
                        </option>
                      ))}
                    </select>
                    <button type="button" className="ghost" onClick={() => remove(x)} aria-label={`Delete ${x.name}`}>
                      Delete
                    </button>
                  </div>
                </article>
              )}
            </Windowed>
          ) : (
            <section className="empty" role="status">
              {state === 'loading' ? (
                <p>Loading</p>
              ) : filter ? (
                <>
                  <h2>Nobody matches that</h2>
                  <p>Try fewer letters, or choose Everyone and Any status.</p>
                </>
              ) : (
                <>
                  <h2>Nobody has registered yet</h2>
                  <p>Everyone who sends the form on the website appears here at once.</p>
                </>
              )}
            </section>
          )}
        </>
      )}
    </main>
  )
}
