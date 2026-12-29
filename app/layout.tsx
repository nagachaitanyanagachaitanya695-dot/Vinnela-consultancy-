import type { Metadata, Viewport } from 'next'
import { SITE } from '@/lib/content'
import { EARLY } from '@/lib/early'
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
        <script dangerouslySetInnerHTML={{ __html: EARLY }} />
      </head>
      <body>
        {children}
      </body>
    </html>
  )
}
