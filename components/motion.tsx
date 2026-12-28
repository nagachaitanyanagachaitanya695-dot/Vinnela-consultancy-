'use client'
import { useEffect, useRef, useState, type HTMLAttributes, type PointerEvent as Move } from 'react'
import { director } from '@/lib/director'

/** Marks each `data-in` element the first time it comes into view. CSS does the rest. */
export function Reveals() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (list) => {
        for (const e of list)
          if (e.isIntersecting) {
            ;(e.target as HTMLElement).dataset.in = 'yes'
            io.unobserve(e.target)
          }
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.1 },
    )
    const add = (root: ParentNode) => root.querySelectorAll('[data-in=""]').forEach((el) => io.observe(el))
    add(document)
    const mo = new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((n) => n instanceof HTMLElement && (n.matches('[data-in=""]') ? io.observe(n) : add(n)))))
    mo.observe(document.body, { childList: true, subtree: true })
    return () => {
      io.disconnect()
      mo.disconnect()
    }
  }, [])
  return null
}

/** Leans towards the pointer, with a moving shine. */
export function Tilt({ max = 14, className = '', children, ...rest }: HTMLAttributes<HTMLDivElement> & { max?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const move = (e: Move) => {
    if (e.pointerType !== 'mouse' || director.still) return
    const el = ref.current!
    const r = el.parentElement!.getBoundingClientRect()
    const x = Math.max(-0.5, Math.min(0.5, (e.clientX - r.left) / r.width - 0.5))
    const y = Math.max(-0.5, Math.min(0.5, (e.clientY - r.top) / r.height - 0.5))
    el.style.setProperty('--ry', `${(x * max).toFixed(2)}deg`)
    el.style.setProperty('--rx', `${(-y * max).toFixed(2)}deg`)
    el.style.setProperty('--gx', `${((x + 0.5) * 100).toFixed(1)}%`)
    el.style.setProperty('--gy', `${((y + 0.5) * 100).toFixed(1)}%`)
    el.dataset.on = ''
  }
  const leave = () => {
    const el = ref.current!
    delete el.dataset.on
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
  }
  return (
    <div {...rest} ref={ref} className={`tilt ${className}`} onPointerMove={move} onPointerLeave={leave}>
      {children}
    </div>
  )
}

/** A ring that trails the mouse, buttons that lean towards it, and a line that shows how far you are. */
export function Pointer() {
  const ring = useRef<HTMLDivElement>(null)
  const line = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const off: (() => void)[] = []
    let x = -99
    let y = -99
    let tx = x
    let ty = y
    let s = 1
    let ts = 1
    if (matchMedia('(pointer: fine)').matches && !document.documentElement.classList.contains('calm')) {
      let btn: HTMLElement | null = null
      const move = (e: PointerEvent) => {
        if (tx === -99) [x, y] = [e.clientX, e.clientY]
        tx = e.clientX
        ty = e.clientY
        const t = e.target as Element
        ts = t.closest?.('a,button,select,input,label') ? 1.8 : 1
        const b = t.closest?.<HTMLElement>('.btn') ?? null
        if (btn && btn !== b) btn.style.translate = ''
        btn = b
        if (b) {
          const r = b.getBoundingClientRect()
          b.style.translate = `${((e.clientX - r.left - r.width / 2) * 0.16).toFixed(1)}px ${((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1)}px`
        }
      }
      const down = () => (s *= 0.6)
      const out = () => ring.current?.removeAttribute('data-on')
      const over = () => ring.current?.setAttribute('data-on', '')
      addEventListener('pointermove', move, { passive: true })
      addEventListener('pointerdown', down, { passive: true })
      document.documentElement.addEventListener('pointerleave', out)
      document.documentElement.addEventListener('pointerenter', over)
      over()
      off.push(() => {
        removeEventListener('pointermove', move)
        removeEventListener('pointerdown', down)
        document.documentElement.removeEventListener('pointerleave', out)
        document.documentElement.removeEventListener('pointerenter', over)
      })
    }
    off.push(
      director.follow((d, dt) => {
        const k = 1 - Math.exp(-dt * 14)
        x += (tx - x) * k
        y += (ty - y) * k
        s += (ts - s) * k
        if (ring.current && tx !== -99) ring.current.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s.toFixed(3)})`
        const run = document.documentElement.scrollHeight - d.vh
        if (line.current) line.current.style.transform = `scaleX(${run > 0 ? (d.y / run).toFixed(4) : 0})`
      }),
    )
    return () => off.forEach((f) => f())
  }, [])
  return (
    <>
      <div className="line" ref={line} aria-hidden />
      <div className="cursor" ref={ring} aria-hidden />
    </>
  )
}

/** For people whose device asks for less motion: a way to have it anyway. */
export function MotionSwitch() {
  const [state, set] = useState<'' | 'on' | 'off'>('')
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) set(document.documentElement.classList.contains('calm') ? 'off' : 'on')
  }, [])
  if (!state) return null
  return (
    <button
      type="button"
      className="btn quiet small motion-switch"
      onClick={() => {
        try {
          localStorage.setItem('motion', state === 'on' ? 'off' : 'on')
        } catch {}
        location.reload()
      }}
    >
      {state === 'on' ? 'Turn motion off' : 'Turn motion on'}
    </button>
  )
}
