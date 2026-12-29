'use client'
import { useEffect, useRef, useState } from 'react'
import { OPENINGS, REGIONS, chatLink, subjectOf } from '@/lib/content'
import { director } from '@/lib/director'
import { findPlace, keepPlace } from '@/lib/place'

/** Pictures of the same places, for browsers without WebGL. */
const FLAT: [number, string][] = [[1, 'hero'], [2, 'states'], [3, 'subjects'], [4, 'teachers'], [5, 'schools'], [6, 'process'], [7, 'register'], [8, 'about'], [9, 'contact'], [10, 'end']]
/** Hands the browser a frame, then carries on. */
const pause = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)))

/** The 3D world, fixed behind the page. It opens with a galaxy of chalk that writes the name. */
export function Stage() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [mode, setMode] = useState<'load' | 'live' | 'flat'>('load')
  const [life, setLife] = useState(0)

  useEffect(() => {
    const el = canvas.current!
    const root = document.documentElement
    let dead = false
    const off: (() => void)[] = []
    const on = <K extends keyof WindowEventMap>(k: K, f: (e: WindowEventMap[K]) => void) => {
      addEventListener(k, f, { passive: true })
      off.push(() => removeEventListener(k, f))
    }
    const still = root.classList.contains('calm')
    const mouse = matchMedia('(pointer: fine)').matches
    const cores = navigator.hardwareConcurrency || 8
    const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 8
    const lite = innerWidth < 760 || !mouse || cores <= 4 || memory <= 4
    let shown = false
    const show = () => {
      if (shown || dead) return
      shown = true
      root.classList.add('ready')
      setTimeout(() => root.classList.add('settled'), 2600)
    }
    // Whatever happens to the 3D, the page itself is never kept waiting.
    const late = setTimeout(() => {
      if (!shown) director.world?.open(true)
      show()
    }, 9000)
    off.push(() => clearTimeout(late))

    director.start(el, still)
    if (life === 0) findPlace()
    off.push(keepPlace())
    if (mouse && !still)
      void import('lenis').then(({ default: Lenis }) => {
        if (!dead) director.lenis = new Lenis({ autoRaf: false, lerp: 0.11 })
      })

    const boot = async () => {
      const { World } = await import('@/three/world')
      if (dead) return
      const pins = OPENINGS.map((o) => ({ city: o.city, region: REGIONS.findIndex((r) => r.id === o.region), subject: subjectOf(o) }))
      const w = new World(el, { pins, lite, still })
      if (process.env.NODE_ENV !== 'production') Object.assign(window, { world: w, director })
      let cw = 0
      let ch = 0
      const size = () => {
        if (el.clientWidth === cw && el.clientHeight === ch) return
        cw = el.clientWidth
        ch = el.clientHeight
        w.resize(cw, ch, Math.min(devicePixelRatio || 1, lite ? 1.3 : 1.75))
        director.wake()
      }
      size()
      on('resize', size)
      el.addEventListener('webglcontextlost', (e) => {
        e.preventDefault()
        if (dead) return
        director.world = null
        show()
        setMode('flat')
        // The phone took the graphics memory back. Ask for it again, twice at most.
        if (life < 2) setTimeout(() => !dead && setLife(life + 1), 1200)
      })
      // Someone who arrives further down, or is already scrolling, should not sit through the opening.
      const deep = still || life > 0 || scrollY > innerHeight * 0.4 || location.hash.length > 1
      if (deep) w.open(true)
      const rush = () => w.open()
      on('wheel', rush)
      on('touchmove', rush)
      on('keydown', rush)
      on('click', rush)
      director.world = w
      setMode('live')
      off.push(director.follow(() => w.opened && show()))
      off.push(() => w.dispose())

      const css = getComputedStyle(root)
      const first = (v: string) => css.getPropertyValue(v).split(',')[0].trim()
      const fonts = { latin: first('--font-latin'), script: first('--font-telugu'), hand: first('--font-hand') }
      const face = Promise.allSettled([
        document.fonts.load(`800 40px ${fonts.latin}`, 'VINEELA'),
        document.fonts.load(`700 40px ${fonts.script}`, 'నమస్కారం'),
        document.fonts.load(`400 40px ${fonts.hand}`),
      ])
      await Promise.race([face, new Promise((r) => setTimeout(r, 1500))])
      if (dead) return
      w.prepare(fonts, still ? () => new Promise((r) => setTimeout(r)) : pause)
        .then(() => director.wake())
        .catch((e) => !dead && console.error(e))

      if (!still) {
        if (mouse) {
          let from: number | null = null
          on('pointermove', (e) => {
            w.point((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2)
            if (from !== null) {
              w.drag(((e.clientX - from) / innerWidth) * 2.4)
              from = e.clientX
            }
          })
          on('pointerdown', (e) => (from = (e.target as Element).closest?.('a,button,input,select,label,form') ? null : e.clientX))
          on('pointerup', () => (from = null))
        } else {
          let x = 0
          const at = (t: Touch) => w.point((t.clientX / innerWidth) * 2 - 1, 1 - (t.clientY / innerHeight) * 2)
          on('touchstart', (e) => {
            x = e.touches[0].clientX
            at(e.touches[0])
          })
          on('touchmove', (e) => {
            const t = e.touches[0]
            at(t)
            w.drag(((t.clientX - x) / innerWidth) * 2.6)
            x = t.clientX
          })
          on('touchend', () => w.lift())
          on('touchcancel', () => w.lift())
        }
        on('click', (e) => {
          if ((e.target as Element).closest?.('a,button,input,select,label,form,dialog')) return
          w.tap(e.clientX, e.clientY)
          root.classList.add('touched')
          // The phone in the contact section is a real way in, too.
          if (w.pick(e.clientX, e.clientY) === 'chat') window.open(chatLink(), '_blank', 'noopener')
        })
      }
    }
    boot().catch((e) => {
      if (process.env.NODE_ENV !== 'production') console.error(e)
      if (dead) return
      director.world = null
      show()
      setMode('flat')
    })

    return () => {
      dead = true
      off.forEach((f) => f())
      director.stop()
    }
  }, [life])

  useEffect(() => {
    if (mode !== 'flat') return
    const pics = document.querySelectorAll<HTMLElement>('.flat img')
    return director.follow((d) => {
      let at = 0
      FLAT.forEach(([v], i) => d.s >= v - 0.5 && (at = i))
      pics.forEach((p, i) => (p.style.opacity = i === at ? '1' : '0'))
    })
  }, [mode])

  return (
    <div className="stage" data-mode={mode} aria-hidden>
      {mode === 'flat' && (
        <div className="flat">
          {FLAT.map(([, k]) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={k} src={`/stage/${k}.webp`} alt="" />
          ))}
        </div>
      )}
      <canvas ref={canvas} key={life} />
      <span className="spark" />
    </div>
  )
}
