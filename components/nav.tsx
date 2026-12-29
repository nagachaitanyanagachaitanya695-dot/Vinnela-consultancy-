'use client'
import { useEffect, useRef, useState } from 'react'
import { CONTACT, NAV, phoneText } from '@/lib/content'
import { director } from '@/lib/director'
import { store } from '@/lib/store'
import { Logo } from './logo'
import { WhatsApp } from './whatsapp'

export function Nav() {
  const bar = useRef<HTMLElement>(null)
  const menu = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)

  // Out of the way while reading down, back as soon as you scroll up.
  useEffect(() => {
    let last = 0
    let travel = 0
    return director.follow((d) => {
      const el = bar.current
      if (!el) return
      const dy = d.y - last
      last = d.y
      if (dy) travel = Math.sign(dy) === Math.sign(travel) ? travel + dy : dy
      el.toggleAttribute('data-solid', d.y > d.vh * 0.2)
      if (d.y < d.vh * 0.5 || travel < -24) el.removeAttribute('data-away')
      else if (travel > 80 && !el.contains(document.activeElement)) el.setAttribute('data-away', '')
    })
  }, [])

  // One listener for every link inside the page.
  useEffect(() => {
    const go = (hash: string, push: boolean) => {
      const id = hash.slice(1)
      if (id === 'school-form') store.set({ side: 'school' })
      if (id === 'register') store.set({ side: 'teacher' })
      const target = document.getElementById(id === 'school-form' ? 'register' : id)
      if (!target) return false
      if (push) history.pushState(null, '', hash)
      director.scrollTo(target, () => {
        const focus = target.querySelector<HTMLElement>('h1,h2') ?? target
        focus.tabIndex = -1
        focus.focus({ preventScroll: true })
      })
      return true
    }
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="#"]')
      const hash = a?.getAttribute('href')
      if (!hash || hash === '#') return
      menu.current?.close()
      if (go(hash, true)) e.preventDefault()
    }
    const pop = () => location.hash && go(location.hash, false)
    if (location.hash) setTimeout(() => go(location.hash, false), 120)
    document.addEventListener('click', click)
    addEventListener('popstate', pop)
    return () => {
      document.removeEventListener('click', click)
      removeEventListener('popstate', pop)
    }
  }, [])

  const show = () => {
    menu.current?.showModal()
    setOpen(true)
    director.lenis?.stop()
  }

  return (
    <>
      <a className="skip" href="#opportunities">
        Skip to openings
      </a>
      <header className="nav" ref={bar} onFocus={() => bar.current?.removeAttribute('data-away')}>
        <a href="#top" aria-label="Vineela Teaching Careers, back to the top">
          <Logo />
        </a>
        <nav aria-label="Main">
          {NAV.map((n) => (
            <a key={n.href} href={n.href}>
              {n.label}
            </a>
          ))}
        </nav>
        <a className="btn small" href="#register">
          Register
        </a>
        <button type="button" className="menu-btn" onClick={show} aria-haspopup="dialog" aria-expanded={open}>
          Menu
        </button>
      </header>
      <dialog
        ref={menu}
        className="menu"
        aria-label="Menu"
        onClose={() => {
          setOpen(false)
          director.lenis?.start()
        }}
      >
        <div className="menu-in">
          <div className="menu-top">
            <Logo />
            <button type="button" onClick={() => menu.current?.close()}>
              Close
            </button>
          </div>
          <ul>
            {[...NAV, { href: '#register', label: 'Register' }].map((n, i) => (
              <li key={n.href} style={{ '--i': i } as React.CSSProperties}>
                <a href={n.href}>{n.label}</a>
              </li>
            ))}
          </ul>
          <p>
            <WhatsApp>Chat on WhatsApp</WhatsApp>
            <a href={`tel:+91${CONTACT.phones[0]}`}>{phoneText(CONTACT.phones[0])}</a>
            <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
          </p>
        </div>
      </dialog>
    </>
  )
}
