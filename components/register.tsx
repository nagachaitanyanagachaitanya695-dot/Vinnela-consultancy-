'use client'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CONTACT, SUBJECTS, chatLink, phoneText, regionById } from '@/lib/content'
import { director } from '@/lib/director'
import { post, uuid } from '@/lib/send'
import { store, useStore } from '@/lib/store'
import { Rise } from './rise'
import { WhatsApp } from './whatsapp'

interface Field {
  id: string
  /** What the server calls it. */
  key: 'name' | 'email' | 'phone' | 'subject' | 'school'
  name: string
  label: string
  type?: string
  hint: string
  auto?: string
  list?: boolean
}
const TEACHER: Field[] = [
  { id: 'teacher-name', key: 'name', name: 'Full name', label: 'Full name', hint: 'Your full name', auto: 'name' },
  { id: 'teacher-email', key: 'email', name: 'Email address', label: 'Email address', type: 'email', hint: 'you@example.com', auto: 'email' },
  { id: 'teacher-phone', key: 'phone', name: 'Phone number', label: 'Phone number', type: 'tel', hint: 'Your phone number', auto: 'tel' },
  { id: 'teacher-subject', key: 'subject', name: 'Subject / specialisation', label: 'Subject / specialisation', hint: 'e.g. English, Primary', list: true },
]
const SCHOOL: Field[] = [
  { id: 'school-name', key: 'school', name: 'School name', label: 'School name', hint: 'Your school name', auto: 'organization' },
  { id: 'school-contact', key: 'name', name: 'Contact person', label: 'Contact person', hint: 'Your name', auto: 'name' },
  { id: 'school-email', key: 'email', name: 'Email address', label: 'Email address', type: 'email', hint: 'you@example.com', auto: 'email' },
  { id: 'school-role', key: 'subject', name: 'Role / subject required', label: 'Role / subject required', hint: 'e.g. Mathematics Teacher' },
]

type Side = 'teacher' | 'school'
interface Letter {
  /** `mail`: the email app has it. `saved`: Vineela has it. `failed`: nobody has it yet. */
  how: 'mail' | 'saved' | 'failed'
  subject: string
  body: string
  href: string
}
const SAYS: Record<Letter['how'], [string, string, string?]> = {
  mail: ['Almost there. Press send in your email app.', 'Your email app should now be open with your details written out, ready to go to Vineela.', `If nothing opened, copy the message and send it to ${CONTACT.email}, or call.`],
  saved: ['Thank you. Vineela has your details.', 'They are saved. If you have a question in the meantime, WhatsApp is the quickest way to ask.'],
  failed: ['Your details did not reach us.', 'The connection did not hold, even after a few tries. Nothing you typed is lost: send it by WhatsApp or email instead, or go back and try again.'],
}

function Face({ side, on, saves }: { side: Side; on: boolean; saves: boolean }) {
  const { applying, teach } = useStore()
  const form = useRef<HTMLFormElement>(null)
  const done = useRef<HTMLDivElement>(null)
  const [sent, setSent] = useState<Letter | null>(null)
  const [busy, setBusy] = useState(false)
  const [wrong, setWrong] = useState<Record<string, string>>({})
  /** One number per registration, so a repeated try is never saved twice. */
  const entry = useRef('')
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

  const send = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (busy) return
    const f = new FormData(e.currentTarget)
    const lines = (teacher ? TEACHER : SCHOOL).map((x) => `${x.label}: ${String(f.get(x.name)).trim()}`)
    if (role) lines.push(`Applying for: ${role.title}, ${role.city}, ${regionById(role.region).name}`)
    const subject = role ? `Application: ${role.title}, ${role.city}` : teacher ? 'Teacher registration' : 'School vacancy'
    const body = `${teacher ? 'Hello Vineela, I would like to register as a teacher.' : 'Hello Vineela, our school has a teaching vacancy.'}\n\n${lines.join('\n')}`
    const href = `mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    setCopied('no')
    setWrong({})
    if (!saves) {
      setSent({ how: 'mail', subject, body, href })
      location.href = href
      return
    }
    entry.current ||= uuid()
    const data = Object.fromEntries((teacher ? TEACHER : SCHOOL).map((x) => [x.key, String(f.get(x.name))]))
    setBusy(true)
    try {
      const a = await post('/api/register', { ...data, id: entry.current, kind: side, applying: role ? `${role.title}, ${role.city}` : '', website: f.get('website') })
      if (a.ok) {
        setSent({ how: 'saved', subject, body, href })
        entry.current = ''
        form.current?.reset()
        if (role) store.set({ applying: null })
      } else setWrong(a.wrong ?? { form: a.error ?? 'Please check the form and try again.' })
    } catch {
      setSent({ how: 'failed', subject, body, href })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={`face ${side}`} inert={!on} aria-hidden={!on}>
      {sent && (
        <div className="done" ref={done} tabIndex={-1} role="status">
          <h3>{SAYS[sent.how][0]}</h3>
          <p>{SAYS[sent.how][1]}</p>
          {SAYS[sent.how][2] && <p>{SAYS[sent.how][2]}</p>}
          {sent.how !== 'saved' && <pre>{sent.body}</pre>}
          <div className="done-go">
            {sent.how !== 'mail' && (
              <WhatsApp className="btn" text={sent.how === 'failed' ? sent.body : undefined}>
                {sent.how === 'failed' ? 'Send by WhatsApp' : 'Chat on WhatsApp'}
              </WhatsApp>
            )}
            {sent.how !== 'saved' && (
              <>
                <a className="btn quiet" href={sent.href}>
                  {sent.how === 'mail' ? 'Open email again' : 'Send by email'}
                </a>
                <button
                  type="button"
                  className="btn quiet"
                  onClick={() =>
                    navigator.clipboard?.writeText(`To: ${CONTACT.email}\nSubject: ${sent.subject}\n\n${sent.body}`).then(
                      () => setCopied('yes'),
                      () => setCopied('failed'),
                    ) ?? setCopied('failed')
                  }
                >
                  {copied === 'yes' ? 'Message copied' : 'Copy the message'}
                </button>
              </>
            )}
            <a className="btn quiet" href={`tel:+91${CONTACT.phones[0]}`}>
              Call {phoneText(CONTACT.phones[0])}
            </a>
          </div>
          {copied === 'failed' && <p className="oops">This browser would not copy. Select the text above instead.</p>}
          <button type="button" className="plain" onClick={() => setSent(null)}>
            Back to the form
          </button>
        </div>
      )}
      {/* The form stays in place behind the answer, so nothing typed is lost. Without scripts it opens the email app by itself. */}
      <form ref={form} onSubmit={send} hidden={!!sent} action={`mailto:${CONTACT.email}`} method="post" encType="text/plain">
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
              <input
                id={x.id}
                name={x.name}
                type={x.type ?? 'text'}
                placeholder={x.hint}
                autoComplete={x.auto}
                list={x.list ? 'subject-list' : undefined}
                required
                maxLength={x.key === 'phone' ? 24 : 120}
                aria-invalid={!!wrong[x.key] || undefined}
                aria-describedby={wrong[x.key] ? `${x.id}-wrong` : undefined}
              />
              {wrong[x.key] && (
                <p className="oops" id={`${x.id}-wrong`}>
                  {wrong[x.key]}
                </p>
              )}
            </div>
          ))}
          {/* People never see this one. Programs that fill in every field do. */}
          <input className="trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        </div>
        {teacher && (
          <datalist id="subject-list">
            {SUBJECTS.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        )}
        <button className="btn" type="submit" aria-disabled={busy || undefined}>
          {busy ? 'Sending' : teacher ? 'Register as teacher' : 'Post a vacancy'}
        </button>
        <p className="note" role={wrong.form ? 'alert' : undefined}>
          {wrong.form ? (
            <>
              {wrong.form} <a href={chatLink()} target="_blank" rel="noopener noreferrer">Open WhatsApp</a>
            </>
          ) : saves ? (
            'Your details go to Vineela only, to match teachers with schools. Ask us any time and we will delete them.'
          ) : (
            'This opens your email app with everything filled in, addressed to Vineela.'
          )}
        </p>
      </form>
    </div>
  )
}

/** `saves`: a database is connected, so the form can store what people send. */
export function Register({ saves }: { saves: boolean }) {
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
            <Face side="teacher" on={side === 'teacher'} saves={saves} />
            <Face side="school" on={side === 'school'} saves={saves} />
          </div>
        </div>
      </div>
    </section>
  )
}
