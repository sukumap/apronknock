import { resolve } from 'node:path'
import { hashPassword } from './auth.ts'
import { dropCode } from './codes.ts'
import { Db } from './db.ts'
import { log } from './log.ts'

function fail(text: string): never { console.error(text); process.exit(1) }
const [what, whose] = process.argv.slice(2), lost = what === 'lost-phone'
if (what && !lost) fail('To remove the second sign-in code of someone who lost their phone: npm run admin lost-phone their@email')
const email = (lost ? whose : process.env.ADMIN_EMAIL)?.trim().toLowerCase(), password = process.env.ADMIN_PASSWORD ?? ''
if (lost && !email) fail('Say whose phone it was: npm run admin lost-phone their@email')
if (!email || (!lost && password.length < 10)) fail('Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 10 characters), then run this again.')
const db = new Db(process.env.DATABASE ?? resolve(import.meta.dirname, '../../data/app.db'))
const u = db.get('SELECT id, role FROM users WHERE email=?', email)
const signOut = (id: number) => { for (const t of ['sessions', 'resets', 'tickets']) db.run(`DELETE FROM ${t} WHERE user_id=?`, id) }
if (lost) {
  if (u?.role !== 'admin') fail('Nobody in the team has that email.')
  db.tx(() => { dropCode(db, u.id); signOut(u.id); log(db, u.id, 'codeLost') })
  console.log(`${email} signs in with only the password now, and is signed out everywhere. Turn the second code on again straight away.`)
} else {
  if (u && u.role !== 'admin') fail('That email belongs to a client or cook account. Use another one.')
  const pass = await hashPassword(password)
  db.tx(() => {
    db.run(`INSERT INTO users(email,pass,role,name) VALUES(?1,?2,'admin','Team') ON CONFLICT(email) DO UPDATE SET pass=?2`, email, pass)
    const { id } = db.get('SELECT id FROM users WHERE email=?', email)!
    // Whoever knew the old password is signed out. A second code stays.
    signOut(id)
    log(db, id, 'account', { detail: u ? 'password' : 'new' })
  })
  console.log(`${email} can now sign in to the team page.`)
}
