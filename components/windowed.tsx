'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'

const SPARE = 6

/**
 * Virtual scrolling: only the rows near the screen exist in the page, so a list
 * of a hundred thousand is as light for a phone as a list of twenty.
 */
export function Windowed<T extends { id: string }>({ items, row, label, near, children }: { items: T[]; row: number; label: string; near?: () => void; children: (item: T) => ReactNode }) {
  const box = useRef<HTMLUListElement>(null)
  const [at, setAt] = useState({ from: 0, to: 20 })
  const more = useRef(near)
  more.current = near

  useEffect(() => {
    let raf = 0
    const look = () => {
      raf = 0
      const top = -(box.current?.getBoundingClientRect().top ?? 0)
      const from = Math.max(0, Math.min(items.length - 1, Math.floor(top / row) - SPARE))
      const to = Math.min(items.length, Math.max(0, Math.ceil((top + innerHeight) / row)) + SPARE)
      setAt((o) => (o.from === from && o.to === to ? o : { from, to }))
      if (to > items.length - 25) more.current?.()
    }
    const soon = () => (raf ||= requestAnimationFrame(look))
    look()
    addEventListener('scroll', soon, { passive: true })
    addEventListener('resize', soon)
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('scroll', soon)
      removeEventListener('resize', soon)
    }
  }, [items, row])

  return (
    <ul ref={box} className="windowed" aria-label={label} style={{ height: items.length * row }}>
      {items.slice(at.from, at.to).map((x, i) => (
        <li key={x.id} style={{ height: row, transform: `translateY(${(at.from + i) * row}px)` }} aria-setsize={items.length} aria-posinset={at.from + i + 1}>
          {children(x)}
        </li>
      ))}
    </ul>
  )
}
