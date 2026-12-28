'use client'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { CONTACT, REGIONS, SUBJECTS, phoneText, plural, regionById, subjectOf, type RegionId } from '@/lib/content'
import { director } from '@/lib/director'
import { matching, store, useStore } from '@/lib/store'
import { Tilt } from './motion'
import { Rise } from './rise'

export function Openings() {
  const q = useStore()
  const list = matching(q)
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
            {plural(list.length)}
            {filtered && (
              <button type="button" onClick={() => store.set({ keyword: '', region: '', subject: '' })}>
                Clear filters
              </button>
            )}
          </p>
        </form>
        {list.length ? (
          <ul className="cards">
            {list.map((o, i) => {
              const r = regionById(o.region)
              const s = subjectOf(o)
              return (
                <li key={o.id} style={{ '--c': r.color, '--n': i - (list.length - 1) / 2, '--i': i } as CSSProperties} data-in="">
                  <Tilt className="card">
                    <div className="card-art">
                      <span className="card-floor" />
                      <Art subject={s} />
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
                        <a className="btn quiet" href="#contact">
                          Ask about it
                        </a>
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
              Try a broader search, or register and Vineela will know what you are looking for. You can also call <a href={`tel:+91${CONTACT.phones[0]}`}>{phoneText(CONTACT.phones[0])}</a>.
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
      </div>
    </section>
  )
}

/** The subject's object, drawn in 3D once the card comes near the screen. */
function Art({ subject }: { subject: number }) {
  const ref = useRef<HTMLImageElement>(null)
  const [src, setSrc] = useState('')
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let dead = false
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        io.disconnect()
        void import('@/three/snap').then(({ snap }) => snap(subject)).then((u) => !dead && setSrc(u))
      },
      { rootMargin: '600px 0px' },
    )
    io.observe(el)
    return () => {
      dead = true
      io.disconnect()
    }
  }, [subject])
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={ref} src={src || undefined} alt="" width={360} height={360} data-on={src ? 'yes' : ''} />
}
