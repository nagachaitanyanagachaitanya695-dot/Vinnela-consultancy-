// node scripts/password.mjs : makes a password for the staff section and the settings to go with it.
// Give your own password as the PASSWORD variable to use that instead.
import { randomBytes, scryptSync } from 'node:crypto'

const LETTERS = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const pick = (n) => Array.from({ length: n }, () => LETTERS[randomBytes(2).readUInt16BE() % LETTERS.length]).join('')
const password = process.env.PASSWORD || [pick(5), pick(5), pick(5), pick(5)].join('-')
if (password.length < 12) {
  console.error('Please choose at least 12 characters.')
  process.exit(1)
}
const salt = randomBytes(16)
const hash = scryptSync(password.normalize('NFKC'), salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 })
console.log(`STAFF_USER=${process.env.STAFF_USER || 'vineela-admin'}`)
console.log(`STAFF_PASSWORD_HASH=${salt.toString('base64url')}.${hash.toString('base64url')}`)
console.log(`STAFF_KEY=${pick(14)}`)
console.log(`SESSION_SECRET=${randomBytes(32).toString('base64url')}`)
if (!process.env.PASSWORD) console.log(`\nPassword (keep it, it is not stored anywhere): ${password}`)
