import type { PayMode, Role } from '@cook/shared'
import { cancelAll } from './bookings.ts'
import { FORMER, publicName } from './cooks.ts'
import type { Db, Row } from './db.ts'
import { closeAsks } from './replace.ts'

/** Closes an account. Past visits belong to the other person too, so they stay without anything that identifies the one who left. */
export function leave(db: Db, u: Row, payMode: PayMode) {
  const role = u.role as Role, client = role === 'client'
  db.tx(() => {
    cancelAll(db, u.id, role, payMode)
    forgetName(db, u.id, role, publicName(u.name))
    db.run(`UPDATE users SET deleted=1, name=?, email=?, pass='', invite=NULL WHERE id=?`, FORMER, `deleted-${u.id}`, u.id)
    for (const t of ['sessions', 'emails', 'notices', 'resets']) db.run(`DELETE FROM ${t} WHERE user_id=?`, u.id)
    db.run('DELETE FROM waitlist WHERE email=?', u.email)
    db.run(`DELETE FROM ${client ? 'clients' : 'cooks'} WHERE user_id=?`, u.id)
    db.run(`UPDATE visit_feedback SET body='' WHERE booking_id IN (SELECT id FROM bookings WHERE ${role}_id=?)`, u.id)
    if (!client) return
    db.run('DELETE FROM kitchen_notes WHERE client_id=?', u.id)
    for (const b of db.all('SELECT DISTINCT b.id FROM bookings b JOIN asks a ON a.booking_id=b.id WHERE b.client_id=? AND b.next_id IS NULL', u.id)) closeAsks(db, b.id, 0)
    db.run(`UPDATE bookings SET street=NULL, entry_notes=NULL, zip='', allergens='[]', avoid='', has_allergy=0, door='' WHERE client_id=?`, u.id)
    db.run(`UPDATE reviews SET body='', ask='', reply='' WHERE booking_id IN (SELECT id FROM bookings WHERE client_id=?)`, u.id)
  })
}

/** The app wrote the name into notes, alerts and emails of the other person. Messages people typed themselves stay as they are. */
function forgetName(db: Db, id: number, role: Role, name: string) {
  // Only whole names, or leaving as "Al" would change "Also".
  const find = new RegExp(`(?<![\\p{L}\\p{N}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'gu')
  const visits = db.all(`SELECT id FROM bookings WHERE ${role}_id=?`, id).map(b => b.id as number), talks = db.all(`SELECT id FROM talks WHERE ${role}_id=?`, id).map(t => t.id as number)
  for (const v of visits) for (const m of db.all('SELECT id, body FROM messages WHERE booking_id=? AND by_role IS NULL', v)) {
    const body = (m.body as string).replace(find, () => FORMER)
    if (body !== m.body) db.run('UPDATE messages SET body=? WHERE id=?', body, m.id)
  }
  for (const path of [...visits.map(v => `/visits/${v}`), ...talks.map(t => `/questions/${t}`)]) {
    for (const n of db.all('SELECT id, text FROM notices WHERE path=?', path)) db.run('UPDATE notices SET text=? WHERE id=?', (n.text as string).replace(find, () => FORMER), n.id)
    for (const m of db.all('SELECT id, subject, body FROM emails WHERE instr(body, ?)>0', `${path}\n`)) db.run('UPDATE emails SET subject=?, body=? WHERE id=?', (m.subject as string).replace(find, () => FORMER), (m.body as string).replace(find, () => FORMER), m.id)
  }
}
