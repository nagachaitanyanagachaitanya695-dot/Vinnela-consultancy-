import { Analytics } from '@vercel/analytics/next'
import { About, Contact, Footer } from '@/components/closing'
import { Greetings } from '@/components/greetings'
import { Hero } from '@/components/hero'
import { Pointer, Reveals } from '@/components/motion'
import { Nav } from '@/components/nav'
import { Openings } from '@/components/openings'
import { Process } from '@/components/process'
import { Register } from '@/components/register'
import { Schools, Teachers } from '@/components/rooms'
import { Stage } from '@/components/stage'
import { States } from '@/components/states'
import { Subjects } from '@/components/subjects'
import { ChatButton } from '@/components/whatsapp'

export default function Page() {
  return (
    <>
      <Stage />
      <Nav />
      <main>
        <Hero />
        <Greetings />
        <Openings />
        <States />
        <Subjects />
        <Teachers />
        <Schools />
        <Process />
        {/* Without a database the form writes an email instead. */}
        <Register saves={!!process.env.DATABASE_URL} />
        <About />
        <Contact />
      </main>
      <Footer />
      <ChatButton />
      <Reveals />
      <Pointer />
      {process.env.NODE_ENV === 'production' && <Analytics />}
    </>
  )
}
