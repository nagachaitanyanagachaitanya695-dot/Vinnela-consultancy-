'use client'
import { useEffect, useRef } from 'react'
import { SUBJECTS } from '@/lib/content'
import { director } from '@/lib/director'

const HELLO: [string, string][] = [['నమస్కారం', 'te'], ['வணக்கம்', 'ta'], ['ನಮಸ್ಕಾರ', 'kn'], ['നമസ്കാരം', 'ml'], ['नमस्ते', 'hi'], ['Welcome', 'en']]

/** Two crossing ribbons: greetings one way, subjects the other. Scrolling pushes them. */
export function Greetings() {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let at = 0
    return director.follow((d, dt) => {
      const el = root.current
      if (!el || d.still) return
      const box = d.box(el)
      if (box.top + box.height < d.y - 200 || box.top > d.y + d.vh + 200) return
      at += dt * (0.022 + Math.min(0.5, Math.abs(d.speed) * 0.05)) * (d.speed < -0.05 ? -1 : 1)
      const f = ((at % 1) + 1) % 1
      const [a, b] = el.children as unknown as HTMLElement[]
      const skew = Math.max(-9, Math.min(9, d.speed * -2.4))
      ;(a.firstElementChild as HTMLElement).style.transform = `translate3d(${(-50 * f).toFixed(3)}%,0,0) skewX(${skew.toFixed(2)}deg)`
      ;(b.firstElementChild as HTMLElement).style.transform = `translate3d(${(-50 + 50 * f).toFixed(3)}%,0,0) skewX(${(-skew).toFixed(2)}deg)`
    })
  }, [])
  const twice = [0, 1]
  return (
    <div className="ribbons" ref={root} aria-hidden>
      <div className="ribbon one">
        <p>
          {twice.map((k) => (
            <span key={k}>
              {[...HELLO, ...HELLO].map(([w, l], i) => (
                <b key={i} lang={l}>
                  {w}
                </b>
              ))}
            </span>
          ))}
        </p>
      </div>
      <div className="ribbon two">
        <p>
          {twice.map((k) => (
            <span key={k}>
              {SUBJECTS.map((s) => (
                <b key={s}>{s}</b>
              ))}
            </span>
          ))}
        </p>
      </div>
    </div>
  )
}
