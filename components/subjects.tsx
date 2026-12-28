'use client'
import { useEffect, useRef, useState } from 'react'
import { SUBJECTS, openingsFor, plural } from '@/lib/content'
import { director } from '@/lib/director'
import { store } from '@/lib/store'
import { Rise } from './rise'

const N = SUBJECTS.length

/** Eighteen subjects on a turning ring. Scroll, drag, or pick one. */
export function Subjects() {
  const root = useRef<HTMLElement>(null)
  const chips = useRef<HTMLUListElement>(null)
  const [at, setAt] = useState(0)

  useEffect(() => {
    let now = -1
    return director.follow((d) => {
      const el = root.current
      if (!el) return
      const v = d.through(el) * (N - 1)
      // Dwell on each subject, then move on.
      const i = Math.floor(v)
      const f = Math.min(1, Math.max(0, (v - i - 0.22) / 0.56))
      const turn = i + f * f * (3 - 2 * f)
      if (d.world) d.world.turn = turn
      const near = Math.round(turn)
      if (near !== now) setAt((now = near))
    })
  }, [])

  // Keep the chosen name in view without moving the page.
  useEffect(() => {
    const ul = chips.current
    const li = ul?.children[at] as HTMLElement | undefined
    if (ul && li) ul.scrollTo({ left: li.offsetLeft - (ul.clientWidth - li.clientWidth) / 2, behavior: director.still ? 'auto' : 'smooth' })
  }, [at])

  const visit = (i: number) => director.into(root.current!, Math.max(0, Math.min(N - 1, i)) / (N - 1))

  const drag = useRef<{ x: number; from: number; id: number; moved: boolean } | null>(null)
  const name = SUBJECTS[at]
  const n = openingsFor(name)

  return (
    <section className="tour subjects" id="subjects" data-view="3" ref={root} aria-label="Subjects">
      <div
        className="pin"
        onPointerDown={(e) => {
          if ((e.target as Element).closest('button,a,ul')) return
          drag.current = { x: e.clientX, from: director.through(root.current!) * (N - 1), id: e.pointerId, moved: false }
        }}
        onPointerMove={(e) => {
          const g = drag.current
          if (!g || g.id !== e.pointerId) return
          const dx = e.clientX - g.x
          if (Math.abs(dx) < 8) return
          g.moved = true
          const to = Math.max(0, Math.min(N - 1, g.from - (dx / innerWidth) * 7))
          const el = root.current!
          const y = el.getBoundingClientRect().top + scrollY + ((el.offsetHeight - director.vh) * to) / (N - 1)
          if (director.lenis) director.lenis.scrollTo(y, { lerp: 0.16, force: true })
          else scrollTo(0, y)
        }}
        onPointerUp={(e) => {
          const g = drag.current
          drag.current = null
          if (g?.moved) return visit(Math.round(director.through(root.current!) * (N - 1)))
          if (!g) return
          const id = director.world?.pick(e.clientX, e.clientY)
          if (typeof id === 'number') visit(id)
        }}
        onPointerCancel={() => (drag.current = null)}
      >
        <div className="pin-in" data-fly>
          <div className="subjects-head">
            <Rise text="A subject for every kind of curious mind." />
            <p className="lead">Find your place across a broad range of teaching subjects and specialisms.</p>
          </div>
          <div className="subjects-foot">
            <div className="now">
              <button type="button" className="step" aria-label="Previous subject" disabled={at === 0} onClick={() => visit(at - 1)}>
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d="M15 5l-7 7 7 7" />
                </svg>
              </button>
              <div aria-live="polite">
                <p className="now-name" key={name}>
                  {[...name].map((c, i) => (
                    <span key={i} style={{ '--i': i } as React.CSSProperties}>
                      {c === ' ' ? '\u00a0' : c}
                    </span>
                  ))}
                </p>
                <a
                  href={n ? '#opportunities' : '#register'}
                  onClick={() => (n ? store.set({ subject: name, region: '', keyword: '' }) : store.set({ teach: name, applying: null, side: 'teacher' }))}
                >
                  {n ? `See ${plural(n)}` : 'Register to teach this'}
                </a>
              </div>
              <button type="button" className="step" aria-label="Next subject" disabled={at === N - 1} onClick={() => visit(at + 1)}>
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
            <ul className="chips" ref={chips} data-lenis-prevent-touch>
              {SUBJECTS.map((s, i) => (
                <li key={s}>
                  <button type="button" aria-pressed={i === at} onClick={() => visit(i)}>
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
