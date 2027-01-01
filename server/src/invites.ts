import { randomBytes } from 'node:crypto'
import type { Invite } from '@cook/shared'
import { publicName } from './cooks.ts'
import type { Db } from './db.ts'

/** Everyone's own link, made the first time they look. It says nothing about who joined, only how many. */
export function inviteOf(db: Db, userId: number): Invite {
  let code = db.get('SELECT invite FROM users WHERE id=?', userId)!.invite as string | null
  if (!code) { code = randomBytes(9).toString('base64url'); db.run('UPDATE users SET invite=? WHERE id=?', code, userId) }
  const n = db.get(`SELECT count(*) joined, coalesce(sum(EXISTS(SELECT 1 FROM bookings b WHERE (b.client_id=u.id OR b.cook_id=u.id) AND b.status='completed')),0) visited FROM users u WHERE invited_by=?`, userId)!
  return { code, joined: n.joined, visited: n.visited }
}
const ownerOf = (db: Db, code: string) => db.get('SELECT id, name FROM users WHERE invite=? AND deleted=0', code)
export const inviterName = (db: Db, code: string) => { const u = ownerOf(db, code); return u ? publicName(u.name) : null }
export const inviterId = (db: Db, code: string | undefined): number | null => (code ? ownerOf(db, code)?.id ?? null : null)
