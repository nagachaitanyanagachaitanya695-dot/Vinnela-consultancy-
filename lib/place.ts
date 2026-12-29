import { director } from './director'

const KEY = 'vineela-place'
interface Place {
  /** The section on screen, and how far into it the reader was. */
  view: string
  into: number
  y: number
}

/** Remembers where the reader is, in this tab only. */
export function keepPlace() {
  let timer = 0
  const save = () => {
    clearTimeout(timer)
    timer = 0
    const all = [...document.querySelectorAll<HTMLElement>('[data-view]')]
    const el = all.reverse().find((x) => director.box(x).top <= scrollY + 2)
    const b = el && director.box(el)
    const p: Place = { view: el?.dataset.view ?? '', into: b ? (scrollY - b.top) / Math.max(1, b.height) : 0, y: scrollY }
    try {
      sessionStorage.setItem(KEY, JSON.stringify(p))
    } catch {}
  }
  const soon = () => (timer ||= window.setTimeout(save, 250))
  const hide = () => document.visibilityState === 'hidden' && save()
  addEventListener('scroll', soon, { passive: true })
  addEventListener('pagehide', save)
  document.addEventListener('visibilitychange', hide)
  return () => {
    clearTimeout(timer)
    removeEventListener('scroll', soon)
    removeEventListener('pagehide', save)
    document.removeEventListener('visibilitychange', hide)
  }
}

/** Coming back or reloading puts the reader where they were, also when the page has a different height now. */
export function findPlace() {
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  const back = nav?.type === 'back_forward' || nav?.type === 'reload' || (document as { wasDiscarded?: boolean }).wasDiscarded
  if (!back) return
  let p: Place | null = null
  try {
    p = JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
  } catch {}
  if (!p || !(p.y >= 40)) return
  const { view, into, y } = p
  const go = () => {
    const el = [...document.querySelectorAll<HTMLElement>('[data-view]')].find((x) => x.dataset.view === view)
    const b = el?.getBoundingClientRect()
    const to = b ? b.top + scrollY + b.height * into : y
    if (Math.abs(scrollY - to) > 4) scrollTo({ top: to, behavior: 'instant' })
  }
  go()
  // The lettering arrives a moment later and moves the page a little. Unless the reader is already moving, follow it.
  let moved = false
  const move = () => (moved = true)
  const signs = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const
  signs.forEach((s) => addEventListener(s, move, { once: true, passive: true }))
  document.fonts.ready.then(() => {
    if (!moved) go()
    signs.forEach((s) => removeEventListener(s, move))
  })
}
