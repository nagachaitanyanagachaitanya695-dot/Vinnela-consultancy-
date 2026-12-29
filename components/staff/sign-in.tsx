'use client'
import { useState, type FormEvent } from 'react'

export function SignIn({ door }: { door: string }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const go = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (busy) return
    const f = new FormData(e.currentTarget)
    setBusy(true)
    setError('')
    try {
      const r = await fetch('/api/staff/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: door, user: f.get('user'), password: f.get('password') }) })
      if (r.ok) return location.reload()
      setError((await r.json().catch(() => ({}))).error ?? 'Signing in did not work. Please try again.')
    } catch {
      setError('No connection. Please try again.')
    }
    setBusy(false)
  }
  return (
    <main className="staff door">
      <form onSubmit={go} method="post">
        <h1>Vineela staff</h1>
        <p>Sign in to see who has registered.</p>
        <label htmlFor="user">ID</label>
        <input id="user" name="user" autoComplete="username" autoCapitalize="none" spellCheck={false} required />
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required />
        {error && (
          <p className="bad" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="go" aria-disabled={busy || undefined}>
          {busy ? 'Signing in' : 'Sign in'}
        </button>
      </form>
    </main>
  )
}
