'use client'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { REGIONS, openingsIn, plural } from '@/lib/content'
import { director } from '@/lib/director'
import { store } from '@/lib/store'
import { Rise } from './rise'

/** A tour of the six regions: scrolling, the list and the 3D map stay in step. */
export function States() {
  const root = useRef<HTMLElement>(null)
  const [at, setAt] = useState(0)
  const hover = useRef(-1)

  useEffect(() => {
    let now = -1
    return director.follow((d) => {
      const el = root.current
      if (!el) return
      const i = Math.min(REGIONS.length - 1, Math.floor(d.through(el) * REGIONS.length * 0.9999))
      if (i !== now) setAt((now = i))
      if (d.world) d.world.region = d.s > 1.7 && d.s < 2.5 ? (hover.current >= 0 ? hover.current : i) : -9
    })
  }, [])

  const visit = (i: number) => director.into(root.current!, (i + 0.5) / REGIONS.length)
  const under = (e: React.PointerEvent | React.MouseEvent) => {
    if ((e.target as Element).closest('.states-side')) return -1
    const id = director.world?.pick(e.clientX, e.clientY)
    return typeof id === 'number' ? id : -1
  }
  const r = REGIONS[at]
  const n = openingsIn(r.id)

  return (
    <section className="tour states" id="states" data-view="2" ref={root}>
      <div
        className="pin"
        onPointerMove={(e) => {
          if (e.pointerType !== 'mouse') return
          hover.current = under(e)
          e.currentTarget.style.cursor = hover.current >= 0 ? 'pointer' : ''
        }}
        onPointerLeave={() => (hover.current = -1)}
        onClick={(e) => {
          const i = under(e)
          if (i >= 0) visit(i)
        }}
      >
        <div className="pin-in" data-fly>
          <div className="states-side">
            <Rise text="Rooted in the South. Open to possibility." />
            <p className="lead">Browse teaching opportunities across the states and regions served by Vineela Teaching Careers.</p>
            <ul className="regions">
              {REGIONS.map((q, i) => {
                const k = openingsIn(q.id)
                return (
                  <li key={q.id}>
                    <button type="button" style={{ '--c': q.color } as CSSProperties} aria-pressed={i === at} onClick={() => visit(i)} onPointerEnter={() => (hover.current = i)} onPointerLeave={() => (hover.current = -1)}>
                      {q.name}
                      {k > 0 && <span aria-label={plural(k)}>{k}</span>}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
          <div className="hello" key={r.id} style={{ '--c': r.color } as CSSProperties}>
            <p className="hello-word" lang={r.lang}>
              {r.hello}
            </p>
            <p>
              {r.sounds} from {r.name}. {n ? `${plural(n)} here right now.` : 'No openings listed here today.'}
            </p>
            <a
              href={n ? '#opportunities' : '#register'}
              onClick={() => (n ? store.set({ region: r.id, subject: '', keyword: '' }) : store.set({ side: 'teacher' }))}
            >
              {n ? `See ${n === 1 ? 'the opening' : 'the openings'}` : 'Register so Vineela can tell you'}
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
