'use client'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CONTACT, SUBJECTS, phoneText, regionById } from '@/lib/content'
import { director } from '@/lib/director'
import { store, useStore } from '@/lib/store'
import { Rise } from './rise'

interface Field {
  id: string
  name: string
  label: string
  type?: string
  hint: string
  auto?: string
  list?: boolean
}
const TEACHER: Field[] = [
  { id: 'teacher-name', name: 'Full name', label: 'Full name', hint: 'Your full name', auto: 'name' },
  { id: 'teacher-email', name: 'Email address', label: 'Email address', type: 'email', hint: 'you@example.com', auto: 'email' },
  { id: 'teacher-phone', name: 'Phone number', label: 'Phone number', type: 'tel', hint: 'Your phone number', auto: 'tel' },
  { id: 'teacher-subject', name: 'Subject / specialisation', label: 'Subject / specialisation', hint: 'e.g. English, Primary', list: true },
]
const SCHOOL: Field[] = [
  { id: 'school-name', name: 'School name', label: 'School name', hint: 'Your school name', auto: 'organization' },
  { id: 'school-contact', name: 'Contact person', label: 'Contact person', hint: 'Your name', auto: 'name' },
  { id: 'school-email', name: 'Email address', label: 'Email address', type: 'email', hint: 'you@example.com', auto: 'email' },
  { id: 'school-role', name: 'Role / subject required', label: 'Role / subject required', hint: 'e.g. Mathematics Teacher' },
]

type Side = 'teacher' | 'school'

function Face({ side, on }: { side: Side; on: boolean }) {
  const { applying, teach } = useStore()
  const form = useRef<HTMLFormElement>(null)
  const done = useRef<HTMLDivElement>(null)
  const [sent, setSent] = useState<{ subject: string; body: string; href: string } | null>(null)
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no')
  const teacher = side === 'teacher'
  const role = teacher ? applying : null

  // A role or subject picked elsewhere on the page fills in the last field.
  useEffect(() => {
    const el = form.current?.elements.namedItem('Subject / specialisation')
    const v = role ? role.title.replace(/ Teacher$/, '') : teach
    if (el instanceof HTMLInputElement && v) el.value = v
  }, [role, teach])
  useEffect(() => {
    if (sent) done.current?.focus({ preventScroll: true })
  }, [sent])

  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const lines = (teacher ? TEACHER : SCHOOL).map((x) => `${x.label}: ${String(f.get(x.name)).trim()}`)
    if (role) lines.push(`Applying for: ${role.title}, ${role.city}, ${regionById(role.region).name}`)
    const subject = role ? `Application: ${role.title}, ${role.city}` : teacher ? 'Teacher registration' : 'School vacancy'
    const body = `${teacher ? 'Hello Vineela, I would like to register as a teacher.' : 'Hello Vineela, our school has a teaching vacancy.'}\n\n${lines.join('\n')}`
    const href = `mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    setCopied('no')
    setSent({ subject, body, href })
    location.href = href
  }

  return (
    <div className={`face ${side}`} inert={!on} aria-hidden={!on}>
      {sent ? (
        <div className="done" ref={done} tabIndex={-1} role="status">
          <h3>Almost there. Press send in your email app.</h3>
          <p>Your email app should now be open with your details written out, ready to go to Vineela.</p>
          <p>If nothing opened, copy the message and send it to {CONTACT.email}, or call.</p>
          <pre>{sent.body}</pre>
          <div className="done-go">
            <button
              type="button"
              className="btn"
              onClick={() =>
                navigator.clipboard?.writeText(`To: ${CONTACT.email}\nSubject: ${sent.subject}\n\n${sent.body}`).then(
                  () => setCopied('yes'),
                  () => setCopied('failed'),
                ) ?? setCopied('failed')
              }
            >
              {copied === 'yes' ? 'Message copied' : 'Copy the message'}
            </button>
            <a className="btn quiet" href={sent.href}>
              Open email again
            </a>
            <a className="btn quiet" href={`tel:+91${CONTACT.phones[0]}`}>
              Call {phoneText(CONTACT.phones[0])}
            </a>
          </div>
          {copied === 'failed' && <p className="oops">This browser would not copy. Select the text above instead.</p>}
          <button type="button" className="plain" onClick={() => setSent(null)}>
            Back to the form
          </button>
        </div>
      ) : (
        <form ref={form} onSubmit={send}>
          <h3>{teacher ? 'Register as a teacher' : 'Share a school vacancy'}</h3>
          <p>{teacher ? 'Tell us a little about your teaching journey.' : 'Help us understand who you are looking for.'}</p>
          {role && (
            <p className="role">
              Applying for {role.title}, {role.city}
              <button type="button" onClick={() => store.set({ applying: null })}>
                Remove
              </button>
            </p>
          )}
          <div className="fields">
            {(teacher ? TEACHER : SCHOOL).map((x) => (
              <div className="field" key={x.id}>
                <label htmlFor={x.id}>{x.label}</label>
                <input id={x.id} name={x.name} type={x.type ?? 'text'} placeholder={x.hint} autoComplete={x.auto} list={x.list ? 'subject-list' : undefined} required />
              </div>
            ))}
          </div>
          {teacher && (
            <datalist id="subject-list">
              {SUBJECTS.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          )}
          <button className="btn" type="submit">
            {teacher ? 'Register as teacher' : 'Post a vacancy'}
          </button>
          <p className="note">This opens your email app with everything filled in, addressed to Vineela.</p>
        </form>
      )}
    </div>
  )
}

export function Register() {
  const { side } = useStore()
  const box = useRef<HTMLDivElement>(null)

  // The whole card floats and leans a little with the mouse.
  useEffect(
    () =>
      director.follow((d) => {
        const el = box.current
        if (!el || d.still || d.s < 6.3 || d.s > 7.7) return
        const t = performance.now() / 1000
        el.style.transform = `translateY(${(Math.sin(t * 0.9) * 6).toFixed(2)}px) rotateZ(${(Math.sin(t * 0.6) * 0.35).toFixed(3)}deg)`
      }),
    [],
  )

  return (
    <section className="register" id="register" data-view="7">
      <div className="wrap" id="school-form">
        <header data-fly>
          <Rise text="Let’s make the right connection." />
          <p className="lead">Choose the path that feels right for you. We will take it from there.</p>
          <div className="sides" role="group" aria-label="Who are you?" data-side={side}>
            <button type="button" aria-pressed={side === 'teacher'} onClick={() => store.set({ side: 'teacher' })}>
              I am a teacher
            </button>
            <button type="button" aria-pressed={side === 'school'} onClick={() => store.set({ side: 'school' })}>
              I am a school
            </button>
          </div>
        </header>
        <div className="float" ref={box}>
          <div className="flip" data-side={side} data-in="">
            <Face side="teacher" on={side === 'teacher'} />
            <Face side="school" on={side === 'school'} />
          </div>
        </div>
      </div>
    </section>
  )
}
