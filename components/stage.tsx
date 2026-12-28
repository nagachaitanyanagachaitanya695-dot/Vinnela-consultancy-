'use client'
import { useEffect, useRef, useState } from 'react'
import { OPENINGS, REGIONS, subjectOf } from '@/lib/content'
import { director } from '@/lib/director'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** The 3D world, fixed behind the page, and the opening scene. */
export function Stage() {
  const canvas = useRef<HTMLCanvasElement>(null)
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

    // The page shows at once; the 3D world fades in behind it when it is built.
    show()
    director.fps = lite ? 20 : 30
    director.start(el, still)
    if (mouse && !still)
      void import('lenis').then(({ default: Lenis }) => {
        if (!dead) director.lenis = new Lenis({ autoRaf: false, lerp: 0.11 })
      })

    // The world on screen; handlers below always talk to the current one.
    let cur: import('@/three/world').World | null = null
    let first = true
    let hurry = still || scrollY > innerHeight * 0.4 || location.hash.length > 1
    const rush = () => (hurry = true)
    on('wheel', rush)
    on('touchmove', rush)
    on('keydown', rush)
    let cw = 0
    let ch = 0
    const size = (force = false) => {
      if (!cur || (!force && el.clientWidth === cw && el.clientHeight === ch)) return
      cw = el.clientWidth
      ch = el.clientHeight
      cur.resize(cw, ch, devicePixelRatio || 1)
      director.wake()
    }
    on('resize', () => size())

    const boot = async () => {
      const css = getComputedStyle(root)
      const first_ = (v: string) => css.getPropertyValue(v).split(',')[0].trim()
      const fonts = { latin: first_('--font-latin'), script: first_('--font-telugu'), hand: first_('--font-hand') }
      const ready = Promise.allSettled([
        document.fonts.load(`800 40px ${fonts.latin}`),
        document.fonts.load(`700 40px ${fonts.script}`, 'నమస్కారం'),
        document.fonts.load(`400 40px ${fonts.hand}`),
      ])
      const [{ World }] = await Promise.all([import('@/three/world'), Promise.race([ready, wait(2500)])])
      if (dead) return
      const pins = OPENINGS.map((o) => ({ city: o.city, region: REGIONS.findIndex((r) => r.id === o.region), subject: subjectOf(o) }))
      const w = new World(el, { fonts, pins, lite, still })
      cur = w
      size(true)
      if (!still) director.world = w
      await w.prepare((v) => {
        w.load(v)
      })
      if (dead || cur !== w) return
      director.world = w
      w.open(still || hurry || !first || scrollY > innerHeight * 0.4)
      first = false
      setMode('live')
      director.wake()
      if (process.env.NODE_ENV !== 'production') Object.assign(window, { world: w, director })
    }

    // Phones can take the 3D away when they run short of memory. Build it again when they give it back,
    // instead of leaving the page without it.
    const lost = (e: Event) => {
      e.preventDefault()
      director.world = null
      setMode('load')
    }
    const restored = () => {
      const old = cur
      cur = null
      old?.abandon()
      boot().catch(fail)
    }
    el.addEventListener('webglcontextlost', lost)
    el.addEventListener('webglcontextrestored', restored)
    off.push(() => {
      el.removeEventListener('webglcontextlost', lost)
      el.removeEventListener('webglcontextrestored', restored)
      cur?.dispose()
    })

    if (!still) {
      if (mouse) on('pointermove', (e) => cur?.point((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2))
      else {
        // Tilt the phone and the world tilts with it.
        let base: [number, number] | null = null
        on('deviceorientation', (e) => {
          if (e.gamma === null || e.beta === null) return
          base ??= [e.gamma, e.beta]
          base[0] += (e.gamma - base[0]) * 0.01
          base[1] += (e.beta - base[1]) * 0.01
          const c = (v: number) => Math.max(-1, Math.min(1, v))
          cur?.point(c((e.gamma - base[0]) / 22), c((base[1] - e.beta) / 26))
        })
      }
      on('click', (e) => {
        if ((e.target as Element).closest?.('a,button,input,select,label,form,dialog')) return
        cur?.tap(e.clientX, e.clientY)
      })
    }
    const fail = (e: unknown) => {
      if (process.env.NODE_ENV !== 'production') console.error(e)
      if (dead) return
      director.world = null
      show()
      setMode('flat')
    }
    boot().catch(fail)

    return () => {
      dead = true
      off.forEach((f) => f())
      director.stop()
    }
  }, [])


  return (
    <div className="stage" data-mode={mode} aria-hidden>
      {mode === 'flat' && <div className="flat" />}
      <canvas ref={canvas} />
    </div>
  )
}
