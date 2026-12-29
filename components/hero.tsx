'use client'
import { useEffect, useRef, type FormEvent } from 'react'
import { REGIONS, SUBJECTS, type RegionId } from '@/lib/content'
import { MotionSwitch } from './motion'
import { director } from '@/lib/director'
import { store } from '@/lib/store'
import { Rise } from './rise'

export function Hero() {
  const title = useRef<HTMLDivElement>(null)

  // Letters lift towards the mouse, like chalk dust being stirred.
  useEffect(() => {
    if (!matchMedia('(pointer: fine)').matches || document.documentElement.classList.contains('calm')) return
    const box = title.current!
    const letters = [...box.querySelectorAll<HTMLElement>('.ri')]
    const lift = letters.map(() => 0)
    let mx = -9999
    let my = -9999
    let dirty = 0
    const move = (e: PointerEvent) => {
      mx = e.clientX
      my = e.clientY
      dirty = 40
    }
    addEventListener('pointermove', move, { passive: true })
    const stop = director.follow((d, dt) => {
      // Only while the mouse moves, and a little after, so the letters settle.
      if (dirty <= 0 || d.y > d.vh || !document.documentElement.classList.contains('ready')) return
      dirty--
      const rects = letters.map((l) => l.parentElement!.getBoundingClientRect())
      letters.forEach((l, i) => {
        const r = rects[i]
        const n = l.parentElement!.children.length
        const k = [...l.parentElement!.children].indexOf(l)
        const cx = r.left + ((k + 0.5) / n) * r.width
        const cy = r.top + r.height / 2
        const near = Math.max(0, 1 - Math.hypot(cx - mx, cy - my) / 190)
        lift[i] += (near * near * (3 - 2 * near) - lift[i]) * (1 - Math.exp(-dt * 10))
        const v = lift[i] < 0.004 ? '0' : lift[i].toFixed(3)
        if (l.dataset.k !== v) {
          l.dataset.k = v
          l.style.setProperty('--k', v)
        }
      })
    })
    return () => {
      removeEventListener('pointermove', move)
      stop()
    }
  }, [])

  const search = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    store.set({ keyword: '', subject: String(f.get('subject') ?? ''), region: String(f.get('region') ?? '') as RegionId | '' })
    director.scrollTo('opportunities')
  }

  return (
    <section className="hero" id="top" data-view="1">
      <div className="hero-in" data-fly>
        <div className="hero-title" ref={title}>
          <Rise as="h1" by="letter" text="Find your next teaching opportunity." now />
          <p className="hero-lead">Connecting passionate teachers with meaningful opportunities across South India. Your next chapter in education starts with the right connection.</p>
        </div>
        <p className="hint">Tap the rings, or drag to spin them</p>
        <MotionSwitch />
        <form className="ask glass" onSubmit={search}>
          <div className="ask-field">
            <label htmlFor="ask-subject">I teach</label>
            <select id="ask-subject" name="subject" defaultValue="">
              <option value="">Any subject</option>
              {SUBJECTS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="ask-field">
            <label htmlFor="ask-region">I want to work in</label>
            <select id="ask-region" name="region" defaultValue="">
              <option value="">Any state</option>
              {REGIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <button className="btn" type="submit">
            Browse opportunities
          </button>
          <a className="btn quiet" href="#register">
            Register as teacher
          </a>
        </form>
      </div>
    </section>
  )
}
