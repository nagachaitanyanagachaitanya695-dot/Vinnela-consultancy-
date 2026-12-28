'use client'
import { useEffect, useRef, useState } from 'react'
import { STEPS } from '@/lib/content'
import { director } from '@/lib/director'
import { Rise } from './rise'

/** Five real steps in order; the camera walks from one to the next. */
export function Process() {
  const root = useRef<HTMLElement>(null)
  const bar = useRef<HTMLSpanElement>(null)
  const [at, setAt] = useState(0)

  useEffect(() => {
    let now = -1
    return director.follow((d) => {
      const el = root.current
      if (!el) return
      const v = d.through(el) * (STEPS.length - 1)
      const i = Math.floor(v)
      const f = Math.min(1, Math.max(0, (v - i - 0.24) / 0.52))
      const walk = i + f * f * (3 - 2 * f)
      if (d.world) d.world.walk = walk
      if (bar.current) bar.current.style.transform = `scaleX(${(walk / (STEPS.length - 1)).toFixed(4)})`
      const near = Math.round(walk)
      if (near !== now) setAt((now = near))
    })
  }, [])

  return (
    <section className="tour process" id="how-it-works" data-view="6" ref={root}>
      <div className="pin">
        <div className="pin-in" data-fly>
          <div className="process-head">
            <Rise text="How Vineela works" />
            <p className="lead">A considered, human process designed to make the right connection feel simple.</p>
          </div>
          <div className="process-foot">
            <div className="track" aria-hidden>
              <span ref={bar} />
            </div>
            <ol>
              {STEPS.map((s, i) => (
                <li key={s.title} data-now={i === at || undefined} data-done={i < at || undefined}>
                  <button type="button" onClick={() => director.into(root.current!, i / (STEPS.length - 1))}>
                    <span className="num">{i + 1}</span>
                    <span className="step-title">{s.title}</span>
                  </button>
                  <p>{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  )
}
