import { resolve } from 'node:path'
import { hashPassword } from './auth.ts'
import { Db } from './db.ts'

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase(), password = process.env.ADMIN_PASSWORD ?? ''
if (!email || password.length < 10) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 10 characters), then run this again.')
  process.exit(1)
}
const db = new Db(process.env.DATABASE ?? resolve(import.meta.dirname, '../../data/app.db'))
const u = db.get('SELECT role FROM users WHERE email=?', email)
if (u && u.role !== 'admin') { console.error('That email belongs to a client or cook account. Use another one.'); process.exit(1) }
db.run(`INSERT INTO users(email,pass,role,name) VALUES(?1,?2,'admin','Team') ON CONFLICT(email) DO UPDATE SET pass=?2`, email, await hashPassword(password))
console.log(`${email} can now sign in to the team page.`)
