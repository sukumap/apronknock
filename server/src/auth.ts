import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import type { Db, Row } from './db.ts'

const derive = promisify(scrypt) as (p: string, s: Buffer, n: number) => Promise<Buffer>
/** The team sees private details, so its members sign in more often. */
const SESSION_DAYS = 60, TEAM_DAYS = 7

export async function hashPassword(password: string) {
  const salt = randomBytes(16)
  return `${salt.toString('hex')}:${(await derive(password.normalize('NFKC'), salt, 64)).toString('hex')}`
}
export async function checkPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(':')
  const got = await derive(password.normalize('NFKC'), Buffer.from(salt!, 'hex'), 64)
  return timingSafeEqual(got, Buffer.from(hash!, 'hex'))
}
/** Compared against when the email is unknown, so both cases take the same time. */
export const DUMMY_HASH = `${'0'.repeat(32)}:${'0'.repeat(128)}`

const digest = (token: string) => createHash('sha256').update(token).digest('hex')

/** Only a hash of the token is stored, so a copied database can't be used to sign in. */
export function startSession(db: Db, userId: number) {
  const token = randomBytes(32).toString('base64url')
  db.run('DELETE FROM sessions WHERE expires_at < ?', Date.now())
  db.run('INSERT INTO sessions VALUES(?,?,?)', digest(token), userId, Date.now() + (db.get('SELECT role FROM users WHERE id=?', userId)?.role === 'admin' ? TEAM_DAYS : SESSION_DAYS) * 864e5)
  return token
}
export const endSession = (db: Db, token: string) => db.run('DELETE FROM sessions WHERE token_hash=?', digest(token))
export const userFor = (db: Db, token: string): Row | undefined =>
  db.get('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND u.deleted=0', digest(token), Date.now())
