'use client'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { REGIONS, SUBJECTS, chatLink, plural, regionById, slug, subjectOf, type RegionId } from '@/lib/content'
import { director } from '@/lib/director'
import { matching, store, useStore } from '@/lib/store'
import { Tilt } from './motion'
import { Rise } from './rise'
import { WhatsApp } from './whatsapp'

/** Cards made at a time. The next ones are made as the reader gets near, so a long list never holds up a phone. */
const LOT = 12

export function Openings() {
  const q = useStore()
  const all = matching(q)
  const [lots, setLots] = useState(1)
  const end = useRef<HTMLDivElement>(null)
  const list = all.slice(0, lots * LOT)
  const rest = all.length > list.length
  useEffect(() => setLots(1), [q.keyword, q.region, q.subject])
  useEffect(() => {
    if (!rest || !end.current) return
    const io = new IntersectionObserver((es) => es[es.length - 1].isIntersecting && setLots((n) => n + 1), { rootMargin: '900px 0px' })
    io.observe(end.current)
    return () => io.disconnect()
  }, [rest, lots])
  const filtered = !!(q.keyword || q.region || q.subject)

  return (
    <section className="openings" id="opportunities" data-view="1.45">
      <div className="wrap">
        <header className="openings-head">
          <Rise text="Latest teaching opportunities" />
          <p data-in="">Explore the opportunities currently shared with the Vineela community.</p>
        </header>
        <form className="finder glass" role="search" aria-label="Find a place to make an impact" onSubmit={(e) => e.preventDefault()} data-in="">
          <div className="field">
            <label htmlFor="f-keyword">Keyword</label>
            <input id="f-keyword" type="search" placeholder="Role, subject or keyword" value={q.keyword} onChange={(e) => store.set({ keyword: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="f-region">State / location</label>
            <select id="f-region" value={q.region} onChange={(e) => store.set({ region: e.target.value as RegionId | '' })}>
              <option value="">All locations</option>
              {REGIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="f-subject">Subject</label>
            <select id="f-subject" value={q.subject} onChange={(e) => store.set({ subject: e.target.value })}>
              <option value="">All subjects</option>
              {SUBJECTS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <p className="finder-count" role="status">
            {plural(all.length)}
            {filtered && (
              <button type="button" onClick={() => store.set({ keyword: '', region: '', subject: '' })}>
                Clear filters
              </button>
            )}
          </p>
        </form>
        {list.length ? (
          <ul className="cards" data-many={all.length > LOT || undefined}>
            {list.map((o, i) => {
              const r = regionById(o.region)
              const s = subjectOf(o)
              return (
                <li key={o.id} style={{ '--c': r.color, '--n': i - (list.length - 1) / 2, '--i': i } as CSSProperties} data-in="">
                  <Tilt className="card">
                    <div className="card-art">
                      <span className="card-floor" />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/objects/${slug(SUBJECTS[s])}.webp`} alt="" width={420} height={420} />
                    </div>
                    <div className="card-text">
                      <h3>{o.title}</h3>
                      <p className="card-place">
                        {o.city}, {r.name}
                      </p>
                      <p className="card-area">{o.area}</p>
                      <div className="card-go">
                        <button
                          type="button"
                          className="btn"
                          onClick={() => {
                            store.set({ applying: o, side: 'teacher' })
                            director.scrollTo('register')
                          }}
                        >
                          Apply for this role
                        </button>
                        <WhatsApp className="btn quiet" text={`Hello Vineela Teaching Careers, I would like to ask about the ${o.title} opening in ${o.city}, ${r.name}.`}>
                          Ask about it
                        </WhatsApp>
                      </div>
                    </div>
                  </Tilt>
                </li>
              )
            })}
          </ul>
        ) : (
          <div className="none glass">
            <h3>No opportunities match those filters.</h3>
            <p>
              Try a broader search, or register and Vineela will know what you are looking for. You can also <a href={chatLink()} target="_blank" rel="noopener noreferrer">ask on WhatsApp</a>.
            </p>
            <a
              className="btn"
              href="#register"
              onClick={() => store.set({ applying: null, teach: q.subject, side: 'teacher' })}
            >
              Register as teacher
            </a>
          </div>
        )}
        {rest && <div ref={end} aria-hidden />}
      </div>
    </section>
  )
}
