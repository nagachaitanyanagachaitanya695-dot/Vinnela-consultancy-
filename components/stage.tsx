'use client'
import { useEffect, useRef, useState } from 'react'
import { OPENINGS, REGIONS, subjectOf } from '@/lib/content'
import { director } from '@/lib/director'

/** Pictures of the same places, for browsers without WebGL. */
const FLAT: [number, string][] = [[1, 'hero'], [2, 'states'], [3, 'subjects'], [4, 'teachers'], [5, 'schools'], [6, 'process'], [7, 'register'], [8, 'about'], [9, 'contact'], [10, 'end']]
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** The 3D world, fixed behind the page, and the opening scene. */
export function Stage() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const count = useRef<HTMLSpanElement>(null)
  const [mode, setMode] = useState<'load' | 'live' | 'flat'>('load')

  useEffect(() => {
    const el = canvas.current!
    const root = document.documentElement
    let dead = false
    const off: (() => void)[] = []
    const on = <K extends keyof WindowEventMap>(k: K, f: (e: WindowEventMap[K]) => void) => {
      addEventListener(k, f, { passive: true })
      off.push(() => removeEventListener(k, f))
    }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const mouse = matchMedia('(pointer: fine)').matches
    const cores = navigator.hardwareConcurrency || 8
    const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 8
    const lite = innerWidth < 760 || !mouse || cores <= 4 || memory <= 4
    const show = () => {
      root.classList.add('ready')
      setTimeout(() => root.classList.add('settled'), 2600)
    }

    director.start(el, still)
    if (mouse && !still)
      void import('lenis').then(({ default: Lenis }) => {
        if (!dead) director.lenis = new Lenis({ autoRaf: false, lerp: 0.11 })
      })

    const boot = async () => {
      const css = getComputedStyle(root)
      const first = (v: string) => css.getPropertyValue(v).split(',')[0].trim()
      const fonts = { latin: first('--font-latin'), script: first('--font-telugu'), hand: first('--font-hand') }
      const ready = Promise.allSettled([
        document.fonts.load(`800 40px ${fonts.latin}`),
        document.fonts.load(`700 40px ${fonts.script}`, 'నమస్కారం'),
        document.fonts.load(`400 40px ${fonts.hand}`),
      ])
      const [{ World }] = await Promise.all([import('@/three/world'), Promise.race([ready, wait(2500)])])
      if (dead) return
      const pins = OPENINGS.map((o) => ({ city: o.city, region: REGIONS.findIndex((r) => r.id === o.region), subject: subjectOf(o) }))
      const w = new World(el, { fonts, pins, lite, still })
      off.push(() => w.dispose())
      let cw = 0
      let ch = 0
      const size = () => {
        if (el.clientWidth === cw && el.clientHeight === ch) return
        cw = el.clientWidth
        ch = el.clientHeight
        w.resize(cw, ch, Math.min(devicePixelRatio || 1, lite ? 1.5 : 1.75))
        director.wake()
      }
      size()
      on('resize', size)
      el.addEventListener('webglcontextlost', (e) => {
        e.preventDefault()
        director.world = null
        show()
        setMode('flat')
      })
      // Someone who arrives further down, or presses a key, should not sit through the opening.
      let hurry = still || scrollY > innerHeight * 0.4 || location.hash.length > 1
      const rush = () => (hurry = true)
      on('wheel', rush)
      on('touchmove', rush)
      on('keydown', rush)
      if (!still) director.world = w
      await w.prepare((v) => {
        w.load(v)
        if (count.current) count.current.textContent = String(Math.round(v * 100))
      })
      if (dead) return
      director.world = w
      while (!w.written && !hurry && !dead) await wait(60)
      if (!hurry) await wait(420)
      if (dead) return
      w.open(still || scrollY > innerHeight * 0.4)
      show()
      setMode('live')
      director.wake()
      if (process.env.NODE_ENV !== 'production') Object.assign(window, { world: w, director })
      if (still) return

      if (mouse) on('pointermove', (e) => w.point((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2))
      else {
        // Tilt the phone and the world tilts with it.
        let base: [number, number] | null = null
        on('deviceorientation', (e) => {
          if (e.gamma === null || e.beta === null) return
          base ??= [e.gamma, e.beta]
          base[0] += (e.gamma - base[0]) * 0.01
          base[1] += (e.beta - base[1]) * 0.01
          const c = (v: number) => Math.max(-1, Math.min(1, v))
          w.point(c((e.gamma - base[0]) / 22), c((base[1] - e.beta) / 26))
        })
      }
      on('click', (e) => {
        if ((e.target as Element).closest?.('a,button,input,select,label,form,dialog')) return
        w.tap(e.clientX, e.clientY)
      })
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
  }, [])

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
      <canvas ref={canvas} />
      <p className="loading">
        Opening the book <span ref={count}>0</span>%
      </p>
    </div>
  )
}
