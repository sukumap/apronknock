import type { Role, Talk, TalkSummary } from '@cook/shared'
import { cookPage, publicName } from './cooks.ts'
import type { Db, Row } from './db.ts'
import { alertTalk, tellTeam } from './email.ts'
import { Oops, must } from './errors.ts'

/** A client can write to this many cooks for the first time in one day. */
const NEW_PER_DAY = 10

function load(db: Db, userId: number, id: number): { t: Row; role: Role } {
  const t = db.get('SELECT * FROM talks WHERE id=? AND (client_id=? OR cook_id=?)', id, userId, userId)
  if (!t) throw new Oops(404, 'We couldn’t find those messages.')
  return { t, role: t.client_id === userId ? 'client' : 'cook' }
}
/** Questions are for cooks clients can find, and for people who still have an account. */
const open = (db: Db, t: Row) => !!cookPage(db, t.cook_id) && !db.get('SELECT 1 FROM users WHERE id=? AND deleted=1', t.client_id)

function summary(db: Db, t: Row, role: Role): TalkSummary {
  const last = db.get('SELECT body, by_role, at FROM talk_messages WHERE talk_id=? ORDER BY id DESC LIMIT 1', t.id)!
  return {
    id: t.id, cookId: t.cook_id, with: publicName(db.get('SELECT name FROM users WHERE id=?', role === 'client' ? t.cook_id : t.client_id)!.name), last: last.body, mine: last.by_role === role,
    unread: db.get('SELECT count(*) n FROM talk_messages WHERE talk_id=? AND id>? AND by_role<>?', t.id, t[`${role}_read`], role)!.n,
  }
}
export function talk(db: Db, userId: number, id: number): Talk {
  const { t, role } = load(db, userId, id)
  return { ...summary(db, t, role), role, open: open(db, t),
    messages: db.all('SELECT * FROM talk_messages WHERE talk_id=? ORDER BY id', id).map(m => ({ id: m.id, by: m.by_role, body: m.body, at: `${m.at.replace(' ', 'T')}Z` })) }
}
export const talks = (db: Db, userId: number, role: Role): TalkSummary[] =>
  db.all(`SELECT t.* FROM talks t WHERE ${role}_id=? ORDER BY (SELECT max(id) FROM talk_messages WHERE talk_id=t.id) DESC LIMIT 100`, userId).map(t => summary(db, t, role))

export function write(db: Db, userId: number, id: number, text: string) {
  const { t, role } = load(db, userId, id), body = text.trim()
  must(body, 'Write a message first.')
  must(open(db, t), 'You can’t write to this person any more.', 409)
  db.tx(() => {
    const last = db.insert('INSERT INTO talk_messages(talk_id,by_role,body) VALUES(?,?,?)', id, role, body)
    db.run(`UPDATE talks SET ${role}_read=? WHERE id=?`, last, id)
    alertTalk(db, id, role, publicName(db.get('SELECT name FROM users WHERE id=?', userId)!.name))
  })
}
/** Starts writing to a cook before any booking, or goes on where the two stopped. */
export function askCook(db: Db, clientId: number, cookId: number, text: string): number {
  must(text.trim(), 'Write a message first.')
  must(cookPage(db, cookId), 'We couldn’t find that cook.', 404)
  let id = db.get('SELECT id FROM talks WHERE client_id=? AND cook_id=?', clientId, cookId)?.id as number | undefined
  if (id === undefined) {
    must(db.get(`SELECT count(*) n FROM talks WHERE client_id=? AND at>datetime('now','-1 day')`, clientId)!.n < NEW_PER_DAY, 'You have asked many cooks today. Wait for some answers first.', 429)
    id = db.insert('INSERT INTO talks(client_id,cook_id) VALUES(?,?)', clientId, cookId)
  }
  write(db, clientId, id, text)
  return id
}
export const readTalk = (db: Db, userId: number, id: number, last: number) => { const { role } = load(db, userId, id); db.run(`UPDATE talks SET ${role}_read=max(${role}_read, ?) WHERE id=?`, last, id) }
export function reportTalk(db: Db, userId: number, id: number, text: string) {
  load(db, userId, id)
  must(text.trim(), 'Describe the problem first.')
  db.run('INSERT INTO reports(talk_id,user_id,body) VALUES(?,?,?)', id, userId, text.trim())
  tellTeam(db, 'New report about a question')
}
