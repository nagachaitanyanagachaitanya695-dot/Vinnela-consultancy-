import type Lenis from 'lenis'
import type { World } from '@/three/world'

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

interface Stop {
  index: number
  top: number
}
interface Fly {
  box: HTMLElement
  el: HTMLElement
  top: number
  bottom: number
  last: string
}

/**
 * One loop for the whole page: smooth scrolling, the camera's place in the 3D
 * world, and the layers of text that come out of the depth and pass the reader.
 */
class Director {
  world: World | null = null
  lenis: Lenis | null = null
  y = 0
  vh = 1
  /** Scroll speed in screens per second, smoothed. */
  speed = 0
  s = 1
  still = false
  private stops: Stop[] = []
  private flies: Fly[] = []
  private canvas: HTMLElement | null = null
  private raf = 0
  private last = 0
  private lastY = 0
  private tint = ''
  private tintAt = 0
  private fns = new Set<(d: Director, dt: number) => void>()
  /** Page positions of elements, measured on resize only, so the loop never forces a layout. */
  private boxes = new WeakMap<Element, { top: number; height: number }>()
  /** Page height, measured with the rest. */
  height = 1
  /** Frames a second while the page sits still (phones lower). Scrolling always runs at full speed. */
  fps = 30
  private gaps: number[] = []
  private n = 0
  private owed = 0
  private off: (() => void)[] = []

  start(canvas: HTMLElement, still: boolean) {
    this.canvas = canvas
    this.still = still
    this.measure()
    const ro = new ResizeObserver(() => this.measure())
    ro.observe(document.body)
    const onResize = () => this.measure()
    const onScroll = () => this.still && this.wake()
    addEventListener('resize', onResize)
    addEventListener('scroll', onScroll, { passive: true })
    this.off = [() => ro.disconnect(), () => removeEventListener('resize', onResize), () => removeEventListener('scroll', onScroll)]
    this.last = performance.now()
    if (!this.raf) this.raf = requestAnimationFrame(this.loop)
  }

  stop() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
    this.off.forEach((f) => f())
    this.off = []
    this.lenis?.destroy()
    this.lenis = null
    this.world?.dispose()
    this.world = null
  }

  /** Run `fn` every frame while mounted. */
  follow(fn: (d: Director, dt: number) => void) {
    this.fns.add(fn)
    this.wake()
    return () => void this.fns.delete(fn)
  }

  measure() {
    this.vh = this.canvas?.clientHeight || innerHeight
    this.boxes = new WeakMap()
    this.height = document.documentElement.scrollHeight
    const box = (el: Element) => {
      const r = el.getBoundingClientRect()
      return { top: r.top + scrollY, bottom: r.bottom + scrollY }
    }
    this.stops = [...document.querySelectorAll<HTMLElement>('[data-view]')].map((el) => ({ index: Number(el.dataset.view), top: box(el).top }))
    this.flies = [...document.querySelectorAll<HTMLElement>('[data-fly]')].map((el) => {
      const host = el.closest('section') ?? el
      return { box: host as HTMLElement, el, ...box(host), last: '' }
    })
    this.wake()
  }

  /** With reduced motion there is no loop, only frames on demand. */
  wake() {
    if (this.still && this.canvas && !this.raf) this.raf = requestAnimationFrame(this.loop)
  }

  /** Where `el` sits on the page, read once and then reused. */
  box(el: Element) {
    let b = this.boxes.get(el)
    if (!b) {
      const r = el.getBoundingClientRect()
      b = { top: r.top + scrollY, height: r.height }
      this.boxes.set(el, b)
    }
    return b
  }

  private loop = (now: number) => {
    this.raf = 0
    if (document.hidden) {
      // Nothing to draw in a hidden tab; look again shortly.
      this.last = now
      if (!this.still) this.raf = requestAnimationFrame(this.loop)
      return
    }
    // Learn how fast the screen refreshes, so the 3D can be drawn evenly at a pace it can hold.
    const gap = now - this.last
    if (gap > 3 && gap < 60 && this.gaps.push(gap) > 30) {
      this.gaps.sort((a, b) => a - b)
      this.world?.refresh(this.gaps[4])
      this.gaps.length = 0
    }
    const dt = Math.min(0.1, Math.max(0.001, (now - this.last) / 1000))
    this.last = now
    this.lenis?.raf(now)
    this.y = scrollY
    const v = (this.y - this.lastY) / this.vh / dt
    this.lastY = this.y
    this.speed += (v - this.speed) * (1 - Math.exp(-dt * 8))
    this.read()
    if (!this.still) this.pass()
    for (const f of this.fns) f(this, dt)
    const w = this.world
    // The page moves on every refresh; the 3D is drawn on every `every`-th one, evenly.
    this.owed += dt
    if (w && ++this.n % w.every === 0) {
      w.goal = this.s
      w.tick(Math.min(0.1, this.owed))
      this.owed = 0
      // Changing a variable on <html> restyles the whole page, so do it a few times a second at most.
      const t = now - this.tintAt > (w.lite ? 400 : 120) ? `#${w.tint.a.getHexString()},#${w.tint.b.getHexString()}` : this.tint
      if (t !== this.tint) {
        this.tintAt = now
        this.tint = t
        const [a, b] = t.split(',')
        document.documentElement.style.setProperty('--a', a)
        document.documentElement.style.setProperty('--b', b)
      }
    }
    if (!this.still) this.raf = requestAnimationFrame(this.loop)
  }

  private read() {
    let s = this.stops[0]?.index ?? 1
    for (let k = 1; k < this.stops.length; k++) {
      const a = this.stops[k - 1]
      const b = this.stops[k]
      const p = clamp01((this.y - (b.top - this.vh)) / this.vh)
      if (p > 0) s = a.index + (b.index - a.index) * p
    }
    this.s = s
  }

  /** Text arrives from far away and leaves past the camera. */
  private pass() {
    const vh = this.vh
    for (const f of this.flies) {
      if (f.top > this.y + vh * 1.2 || f.bottom < this.y - vh * 0.2) continue
      const inn = f.top <= 0 ? 1 : clamp01((this.y + vh - f.top) / vh)
      const out = clamp01((this.y + vh - f.bottom) / vh)
      const last = f.bottom >= this.height - 4
      const o = last ? 0 : out
      const y = -(1 - inn) * vh * 0.55 + o * vh * 0.62
      const z = -(1 - inn) * 900 + o * o * 620
      const a = clamp01((inn - 0.5) * 2.4) * clamp01(1 - (o - 0.12) * 2.4)
      const css = inn === 1 && o === 0 ? '' : `perspective(1100px) translate3d(0,${y.toFixed(1)}px,${z.toFixed(1)}px) rotateX(${((1 - inn) * 16 - o * 10).toFixed(2)}deg)`
      const key = css + a.toFixed(3)
      if (key === f.last) continue
      f.last = key
      f.el.style.transform = css
      f.el.style.opacity = a === 1 ? '' : a.toFixed(3)
      f.el.style.pointerEvents = a < 0.2 ? 'none' : ''
    }
  }

  /** How far the reader is through a tall section with a sticky inside, 0..1. */
  through(el: HTMLElement) {
    const b = this.box(el)
    const run = b.height - this.vh
    return run > 0 ? clamp01((this.y - b.top) / run) : 0
  }

  /** Scroll to a point inside a tall section. */
  into(el: HTMLElement, p: number) {
    this.scrollTo(el.getBoundingClientRect().top + scrollY + (el.offsetHeight - this.vh) * p)
  }

  scrollTo(target: string | HTMLElement | number, done?: () => void) {
    const el = typeof target === 'string' ? document.getElementById(target.replace('#', '')) : target
    if (el === null) return
    const y = typeof el === 'number' ? el : el.getBoundingClientRect().top + scrollY
    const far = Math.abs(y - scrollY) / Math.max(1, this.vh)
    if (this.lenis && !this.still) {
      this.lenis.scrollTo(y, { duration: Math.min(3.2, 0.9 + far * 0.14), easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2), force: true, onComplete: done })
    } else {
      window.scrollTo({ top: y, behavior: this.still ? 'auto' : 'smooth' })
      if (done) setTimeout(done, this.still ? 0 : 900)
    }
  }
}

export const director = new Director()
