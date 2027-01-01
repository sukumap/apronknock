import { resolve } from 'node:path'
import { buildApp } from './app.ts'
import { backup, finishRestore } from './backup.ts'
import { Db } from './db.ts'
import { weatherService } from './weather.ts'

const root = resolve(import.meta.dirname, '../..')
const path = process.env.DATABASE ?? resolve(root, 'data/app.db')
if (finishRestore(path)) console.log('An older copy of the data was put back.')
const db = new Db(path)
const production = process.env.NODE_ENV === 'production'
const app = await buildApp(db, {
  web: process.env.WEB_DIR ?? resolve(root, 'app/dist'),
  // In development the website can also run from the Expo dev server.
  origins: process.env.ORIGINS?.split(',') ?? (production ? [] : ['http://localhost:8081']),
  // Practice payments pretend to charge people, so a live server never uses them.
  practicePayments: !production,
  publicUrl: process.env.PUBLIC_URL || undefined,
  forecast: process.env.WEATHER === 'off' ? undefined : weatherService(process.env.PUBLIC_URL || undefined),
  showResetLink: !production,
  // On your own computer the sample team account works without one.
  requireTeamCode: production,
  testCode: process.env.TEST_SITE === '1' ? (process.env.TEST_CODE ?? '').trim() : undefined,
  limitSignIns: Number(process.env.SIGN_IN_LIMIT) || undefined,
  trustProxy: process.env.TRUST_PROXY === '1', log: true,
})
const port = Number(process.env.PORT ?? 3000)
await app.listen({ port, host: process.env.HOST ?? '0.0.0.0' })
console.log(`Ready at http://localhost:${port}`)
// One copy a day, and never a stopped server because of a full disk.
const copy = () => { try { backup(db, path) } catch (e) { console.error('The daily copy of the data failed.', e) } }
copy(); setInterval(copy, 3_600_000).unref()
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, async () => { await app.close(); db.raw.close(); process.exit(0) })
