import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import qrcode from 'qrcode-generator'
import { APP_NAME } from '@cook/shared'
import type { CodeSetup } from '@cook/shared'
import type { Db, Row } from './db.ts'
import { must } from './errors.ts'

/**
 * The second step of signing in for the team: six digits from an app on the phone, such as Google Authenticator, or a backup code from paper.
 * The digits follow RFC 6238 (SHA-1, 30 seconds), which is what those apps expect.
 */
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', STEP = 30, TICKET_MINUTES = 10, BACKUPS = 10
/** Wrong codes for one person in an hour, over all tries to sign in. Guessing six digits would take years. */
const MAX_WRONG = 15
const hash = (t: string) => createHash('sha256').update(t).digest('hex')

export function base32(b: Uint8Array): string {
  let bits = '', out = ''
  for (const x of b) bits += x.toString(2).padStart(8, '0')
  for (let i = 0; i < bits.length; i += 5) out += LETTERS[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)]
  return out
}
function bytes(key: string): Buffer {
  const bits = [...key].map(c => LETTERS.indexOf(c).toString(2).padStart(5, '0')).join('')
  return Buffer.from((bits.match(/.{8}/g) ?? []).map(x => parseInt(x, 2)))
}
export const stepAt = (ms = Date.now()) => Math.floor(ms / 1000 / STEP)
export function digits(key: string, step: number): string {
  const count = Buffer.alloc(8)
  count.writeBigUInt64BE(BigInt(step))
  const h = createHmac('sha1', bytes(key)).update(count).digest(), from = h[19]! & 15
  return String((h.readUInt32BE(from) & 0x7fffffff) % 1_000_000).padStart(6, '0')
}
/** The step this code belongs to, or null. A phone's clock may be half a minute off. A step up to `last` was used before. */
function stepOf(key: string, code: string, last: number): number | null {
  const now = stepAt()
  return [now, now - 1, now + 1].find(s => s > last && timingSafeEqual(Buffer.from(digits(key, s)), Buffer.from(code))) ?? null
}

/** Wrong codes are counted in the database, so a restart doesn't give anyone new tries. */
function wrong(db: Db, id: number): never {
  const hour = Math.floor(Date.now() / 3_600_000)
  db.run('UPDATE users SET code_wrong=CASE WHEN code_hour=?1 THEN code_wrong+1 ELSE 1 END, code_hour=?1 WHERE id=?2', hour, id)
  must(false, 'That code isn’t right. Codes change every 30 seconds, so try the next one.', 403)
}
/** Accepts the digits from the phone or a backup code, each only once. Says which it was. */
export function useCode(db: Db, id: number, typed: string): 'phone' | 'backup' {
  const u = db.get('SELECT code_key, code_step, code_wrong, code_hour FROM users WHERE id=?', id)!
  must(u.code_key, 'This account has no second code.', 409)
  must(u.code_hour !== Math.floor(Date.now() / 3_600_000) || u.code_wrong < MAX_WRONG, 'Too many wrong codes. Try again in an hour.', 429)
  const code = typed.replace(/[\s-]/g, '').toUpperCase()
  if (/^\d{6}$/.test(code)) {
    const step = stepOf(u.code_key, code, u.code_step)
    if (step !== null && db.run('UPDATE users SET code_step=?1, code_wrong=0 WHERE id=?2 AND code_step<?1', step, id).changes) return 'phone'
  // Backup codes have no 0 and no 1, so those are misread letters.
  } else if (db.run('DELETE FROM backup_codes WHERE user_id=? AND code_hash=?', id, hash(code.replaceAll('0', 'O').replaceAll('1', 'I'))).changes) {
    db.run('UPDATE users SET code_wrong=0 WHERE id=?', id)
    return 'backup'
  }
  return wrong(db, id)
}

/** After the right password. It is worth nothing without the code, and runs out soon. */
export function giveTicket(db: Db, id: number): string {
  const ticket = randomBytes(32).toString('base64url')
  db.run('DELETE FROM tickets WHERE expires_at<?', Date.now())
  db.run('INSERT INTO tickets VALUES(?,?,?)', hash(ticket), id, Date.now() + TICKET_MINUTES * 60_000)
  return ticket
}
export function useTicket(db: Db, ticket: string, code: string): { id: number; by: 'phone' | 'backup' } {
  const t = db.get('SELECT t.user_id id FROM tickets t JOIN users u ON u.id=t.user_id WHERE t.ticket_hash=? AND t.expires_at>? AND u.deleted=0', hash(ticket), Date.now())
  must(t, 'That took too long. Sign in with your password again.', 410)
  const by = useCode(db, t.id, code)
  db.run('DELETE FROM tickets WHERE user_id=?', t.id)
  return { id: t.id, by }
}

/** A new key, which counts only after the person has typed a code from it. Until then the old one stays. */
export function newKey(db: Db, u: Row): CodeSetup {
  const key = base32(randomBytes(20)), link = `otpauth://totp/${encodeURIComponent(`${APP_NAME}:${u.email}`)}?secret=${key}&issuer=${encodeURIComponent(APP_NAME)}`
  db.run('UPDATE users SET code_new=? WHERE id=?', key, u.id)
  const q = qrcode(0, 'M')
  q.addData(link); q.make()
  const n = q.getModuleCount()
  return { key: key.match(/.{4}/g)!.join(' '), link, qr: Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => (q.isDark(y, x) ? '1' : '0')).join('')) }
}
export function confirmKey(db: Db, id: number, typed: string): string[] {
  const u = db.get('SELECT code_new, code_wrong, code_hour FROM users WHERE id=?', id)!, code = typed.replace(/\s/g, '')
  must(u.code_new, 'Start again, so that you get a new key.', 409)
  must(u.code_hour !== Math.floor(Date.now() / 3_600_000) || u.code_wrong < MAX_WRONG, 'Too many wrong codes. Try again in an hour.', 429)
  const step = /^\d{6}$/.test(code) ? stepOf(u.code_new, code, 0) : null
  if (step === null) return wrong(db, id)
  return db.tx(() => {
    db.run('UPDATE users SET code_key=code_new, code_new=NULL, code_step=?, code_wrong=0 WHERE id=?', step, id)
    return newBackups(db, id)
  })
}
/** Shown once. Only hashes are kept. */
export function newBackups(db: Db, id: number): string[] {
  const made = Array.from({ length: BACKUPS }, () => Array.from({ length: 10 }, () => LETTERS[randomInt(32)]).join(''))
  db.run('DELETE FROM backup_codes WHERE user_id=?', id)
  for (const c of made) db.run('INSERT INTO backup_codes VALUES(?,?)', id, hash(c))
  return made.map(c => `${c.slice(0, 5)}-${c.slice(5)}`)
}
/** Also the way back in when the phone and the backup codes are gone. */
export function dropCode(db: Db, id: number) {
  db.run('UPDATE users SET code_key=NULL, code_new=NULL, code_step=0, code_wrong=0 WHERE id=?', id)
  db.run('DELETE FROM backup_codes WHERE user_id=?', id)
  db.run('DELETE FROM tickets WHERE user_id=?', id)
}
export const codeOf = (db: Db, u: Row, needed: boolean) => ({ on: !!u.code_key, needed, backups: db.get('SELECT count(*) n FROM backup_codes WHERE user_id=?', u.id)!.n as number })
