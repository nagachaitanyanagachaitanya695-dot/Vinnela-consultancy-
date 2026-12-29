import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = { title: 'Page not found | Vineela Teaching Careers', robots: { index: false } }

export default function NotFound() {
  return (
    <main className="lost">
      <h1>This page is not here.</h1>
      <p>The address may have changed. Everything about Vineela starts on the first page.</p>
      <Link className="btn" href="/">
        Go to the first page
      </Link>
    </main>
  )
}
