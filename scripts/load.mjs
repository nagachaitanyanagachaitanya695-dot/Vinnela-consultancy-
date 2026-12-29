// pnpm load [address] : how many people can this copy of the site take?
// Start one with `pnpm build && pnpm start`, on your own computer. It refuses other
// addresses: hosts such as Vercel ask for permission before a load test.
import http from 'node:http'
import { randomUUID } from 'node:crypto'

const base = new URL(process.argv[2] ?? 'http://localhost:3000')
if (!['localhost', '127.0.0.1'].includes(base.hostname)) {
  console.error('This only tests a copy on your own computer.')
  process.exit(1)
}
const SECONDS = Number(process.env.SECONDS ?? 4)
const STEPS = (process.env.PEOPLE ?? '50,250,1000').split(',').map(Number)
const agent = new http.Agent({ keepAlive: true, maxSockets: Infinity })

const send = (path, body) =>
  new Promise((done) => {
    const t = performance.now()
    const ip = Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 250)).join('.')
    const r = http.request(new URL(path, base), { agent, method: body ? 'POST' : 'GET', timeout: 15000, headers: { 'accept-encoding': 'gzip, br', 'x-real-ip': ip, ...(body && { 'content-type': 'application/json', origin: base.origin }) } }, (m) => {
      m.resume()
      m.on('end', () => done([performance.now() - t, m.statusCode]))
    })
    r.on('timeout', () => r.destroy())
    r.on('error', () => done([performance.now() - t, 0]))
    r.end(body && JSON.stringify(body()))
  })
const person = () => ({ id: randomUUID(), kind: 'teacher', name: 'Load test', email: 'load@example.com', phone: '9000000000', subject: 'English' })

for (const [name, path, body] of [['Open the page', '/'], ['Register', '/api/register', person], ['Health check', '/api/health']]) {
  console.log(`\n${name}`)
  for (const people of STEPS) {
    const end = performance.now() + SECONDS * 1000
    const all = []
    await Promise.all(Array.from({ length: people }, async () => { while (performance.now() < end) all.push(await send(path, body)) }))
    const times = all.map((x) => x[0]).sort((a, b) => a - b)
    const good = all.filter((x) => x[1] === 200).length
    const at = (p) => Math.round(times[Math.floor((times.length - 1) * p)])
    const codes = [...new Set(all.map((x) => x[1]).filter((c) => c !== 200))].join(', ')
    console.log(`  ${String(people).padStart(5)} at once: ${String(Math.round(good / SECONDS)).padStart(6)} a second, half within ${at(0.5)} ms, 95% within ${at(0.95)} ms, ${all.length - good} failed${codes ? ` (${codes})` : ''}`)
  }
}
process.exit(0)
