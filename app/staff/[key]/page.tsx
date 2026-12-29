import type { Metadata, Viewport } from 'next'
import { notFound } from 'next/navigation'
import { Desk } from '@/components/staff/desk'
import { SignIn } from '@/components/staff/sign-in'
import { connected } from '@/lib/server/db'
import { rightKey, session } from '@/lib/server/staff'
import '../staff.css'

export const metadata: Metadata = { title: 'Staff | Vineela Teaching Careers', description: '', robots: { index: false, follow: false }, alternates: {}, openGraph: null, twitter: null }
export const viewport: Viewport = { themeColor: '#ffffff', colorScheme: 'light' }

/** Without the right address this page does not exist, whatever anyone tries. */
export default async function Page({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params
  if (!rightKey(key)) notFound()
  const token = await session()
  return token ? <Desk token={token} on={connected()} /> : <SignIn door={key} />
}
