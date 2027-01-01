import { createHash, randomBytes } from 'node:crypto'
import { APP_NAME } from '@cook/shared'
import { hashPassword } from './auth.ts'
import type { Db } from './db.ts'
import { must } from './errors.ts'
import { PUBLIC_URL } from './email.ts'

const MINUTES = 60, MOST_PER_HOUR = 5
const hash = (t: string) => createHash('sha256').update(t).digest('hex')

/** Writes the email with a link that works once, for an hour. Returns the link's path, or null when nobody has this address. */
export function askReset(db: Db, email: string): string | null {
  const u = db.get('SELECT id FROM users WHERE email=? AND deleted=0', email.trim())
  if (!u) return null
  // Nobody can fill someone else's inbox with these.
  if (db.get(`SELECT count(*) n FROM emails WHERE user_id=? AND subject LIKE 'Choose a new %' AND at>datetime('now','-1 hour')`, u.id)!.n >= MOST_PER_HOUR) return null
  const token = randomBytes(32).toString('base64url'), path = `/reset?token=${token}`
  db.run('DELETE FROM resets WHERE user_id=? OR expires_at<?', u.id, Date.now())
  db.run('INSERT INTO resets(token_hash,user_id,expires_at) VALUES(?,?,?)', hash(token), u.id, Date.now() + MINUTES * 60_000)
  db.run('INSERT INTO emails(user_id,subject,body) VALUES(?,?,?)', u.id, `Choose a new ${APP_NAME} password`,
    `Someone asked for a new password for your ${APP_NAME} account.\n\nChoose one here within an hour: ${PUBLIC_URL}${path}\n\nIf it wasn’t you, ignore this email. Your password stays the same.`)
  return path
}
/** Sets the new password and signs every device out. */
export async function finishReset(db: Db, token: string, password: string): Promise<number> {
  const find = () => db.get('SELECT r.user_id id FROM resets r JOIN users u ON u.id=r.user_id WHERE r.token_hash=? AND r.expires_at>? AND u.deleted=0', hash(token), Date.now())
  must(find(), 'This link has expired or was already used. Ask for a new one.', 410)
  const pass = await hashPassword(password)
  return db.tx(() => {
    const u = find()
    must(u, 'This link has expired or was already used. Ask for a new one.', 410)
    db.run('UPDATE users SET pass=? WHERE id=?', pass, u.id)
    db.run('DELETE FROM sessions WHERE user_id=?', u.id)
    db.run('DELETE FROM resets WHERE user_id=?', u.id)
    db.run('DELETE FROM emails WHERE user_id=? AND sent=0 AND subject LIKE ?', u.id, 'Choose a new %')
    return u.id as number
  })
}
