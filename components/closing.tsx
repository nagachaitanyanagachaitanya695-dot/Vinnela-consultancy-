import { CONTACT, SITE, phoneText } from '@/lib/content'
import { Logo } from './logo'
import { Rise } from './rise'
import { WhatsApp } from './whatsapp'

export function About() {
  return (
    <section className="about" id="about" data-view="8">
      <div className="wrap">
        <div className="side left">
          <Rise text="Good teaching starts with the right connection." />
          <p className="lead" data-in="">
            Vineela Teaching Careers is built to connect schools and teachers across South India. We believe that when the right people find the right opportunity, classrooms become places where both teachers and students can thrive.
          </p>
          <p data-in="">Our purpose is simple: to make discovering and sharing teaching opportunities more thoughtful, accessible, and human.</p>
          <p className="notice glass" data-in="">
            <strong>Please note</strong> Vineela Teaching Careers is a platform that connects teachers and schools. Please verify all opportunity details directly with the concerned school before making any decisions.
          </p>
        </div>
      </div>
    </section>
  )
}

export function Contact() {
  return (
    <section className="contact" id="contact" data-view="9">
      <div className="wrap" data-fly>
        <div className="side left">
          <Rise text="We would love to hear from you." />
          <p className="lead">Have a question or an opportunity to share? WhatsApp opens our chat with your first message already typed.</p>
          <p className="contact-go">
            <WhatsApp className="btn big">Chat on WhatsApp</WhatsApp>
            <a className="btn quiet" href={`mailto:${CONTACT.email}?subject=${encodeURIComponent('A question for Vineela')}`}>
              Write an email
            </a>
          </p>
          <ul className="ways">
            {CONTACT.phones.map((p) => (
              <li key={p}>
                <a href={`tel:+91${p}`}>{phoneText(p)}</a>
              </li>
            ))}
            <li>
              <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
            </li>
            <li>{CONTACT.place}</li>
          </ul>
        </div>
      </div>
    </section>
  )
}

export function Footer() {
  return (
    <footer className="footer">
      <section className="end" data-view="10" aria-label="Site links">
        <div className="end-links glass">
          <div className="end-brand">
            <Logo />
            <p>Connecting talent with opportunity across South India.</p>
          </div>
          <nav aria-label="Explore">
            <h2>Explore</h2>
            <a href="#opportunities">Opportunities</a>
            <a href="#states">States</a>
            <a href="#about">About Vineela</a>
          </nav>
          <nav aria-label="For you">
            <h2>For you</h2>
            <a href="#for-teachers">For teachers</a>
            <a href="#for-schools">For schools</a>
            <a href="#register">Register</a>
          </nav>
          <nav aria-label="Contact">
            <h2>Contact</h2>
            <WhatsApp>Chat on WhatsApp</WhatsApp>
            <a href={`tel:+91${CONTACT.phones[0]}`}>{phoneText(CONTACT.phones[0])}</a>
            <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
            <span>{CONTACT.place}</span>
          </nav>
          <p className="legal">
            © {SITE.name}. All rights reserved. Map outlines from{' '}
            <a href="https://github.com/VictorCazanave/svg-maps" rel="noreferrer" target="_blank">
              SVG Maps
            </a>{' '}
            (CC BY 4.0), simplified.
          </p>
        </div>
      </section>
    </footer>
  )
}
