import type { Metadata, Viewport } from 'next'
import { Analytics } from '@vercel/analytics/next'
import { SITE } from '@/lib/content'
import { fontVars } from './fonts'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: SITE.title,
  description: SITE.description,
  alternates: { canonical: '/' },
  openGraph: { type: 'website', url: '/', siteName: SITE.name, title: SITE.title, description: SITE.description, locale: 'en_IN' },
  twitter: { card: 'summary_large_image', title: SITE.title, description: SITE.description },
}
export const viewport: Viewport = { themeColor: '#030718', colorScheme: 'dark' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontVars} suppressHydrationWarning>
      <head>
        {/* Motion only hides things when scripts can bring them back. */}
        <script dangerouslySetInnerHTML={{ __html: "(function(c){c.add('js');var on;try{on=localStorage.getItem('motion')==='on'}catch(e){}if(!on&&matchMedia('(prefers-reduced-motion: reduce)').matches)c.add('calm')})(document.documentElement.classList)" }} />
      </head>
      <body>
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
