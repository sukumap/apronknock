import { resolve } from 'node:path'
import { buildApp } from './app.ts'
import { Db } from './db.ts'
import { weatherService } from './weather.ts'

const root = resolve(import.meta.dirname, '../..')
const db = new Db(process.env.DATABASE ?? resolve(root, 'data/app.db'))
const production = process.env.NODE_ENV === 'production'
const app = await buildApp(db, {
  web: process.env.WEB_DIR ?? resolve(root, 'app/dist'),
  // In development the website can also run from the Expo dev server.
  origins: process.env.ORIGINS?.split(',') ?? (production ? [] : ['http://localhost:8081']),
  // Practice payments pretend to charge people, so a live server never uses them.
  practicePayments: !production,
  publicUrl: process.env.PUBLIC_URL,
  forecast: process.env.WEATHER === 'off' ? undefined : weatherService(process.env.PUBLIC_URL),
  showResetLink: !production,
  trustProxy: process.env.TRUST_PROXY === '1', log: true,
})
const port = Number(process.env.PORT ?? 3000)
await app.listen({ port, host: process.env.HOST ?? '0.0.0.0' })
console.log(`Ready at http://localhost:${port}`)
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, async () => { await app.close(); db.raw.close(); process.exit(0) })
