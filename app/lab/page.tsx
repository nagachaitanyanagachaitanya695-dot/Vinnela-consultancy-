'use client'
import { useEffect, useRef } from 'react'
import { World } from '@/three/world'

export default function Lab() {
  const c = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const css = getComputedStyle(document.documentElement)
    const first = (v: string) => css.getPropertyValue(v).split(',')[0].trim()
    const fonts = { latin: first('--font-latin'), script: first('--font-telugu'), hand: first('--font-hand') }
    const q = new URLSearchParams(location.search)
    void Promise.allSettled([document.fonts.load(`800 40px ${fonts.latin}`), document.fonts.load(`700 40px ${fonts.script}`, 'నమస్కారం'), document.fonts.load(`400 40px ${fonts.hand}`)]).then(async () => {
      const w = new World(c.current!, { fonts, lite: q.has('lite'), still: false, pins: [{ city: 'Hyderabad', region: 0, subject: 0 }, { city: 'Bengaluru', region: 2, subject: 1 }, { city: 'Chennai', region: 3, subject: 17 }] })
      w.resize(innerWidth, innerHeight, 1)
      await w.prepare(() => {})
      w.load(1)
      Object.assign(window, { w })
    })
  }, [])
  return <canvas ref={c} style={{ position: 'fixed', inset: 0, width: '100vw', height: '100vh' }} />
}
