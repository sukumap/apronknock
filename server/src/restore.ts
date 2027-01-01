import { resolve } from 'node:path'
import { askRestore, backups } from './backup.ts'

const path = process.env.DATABASE ?? resolve(import.meta.dirname, '../../data/app.db'), day = process.argv[2]
if (!day) console.log(`Copies: ${backups(path).map(f => f.slice(0, -3)).join(', ') || 'none yet'}\nTo put one back: npm run restore 2027-01-31`)
else try { askRestore(path, day); console.log(`Restart the server to go back to ${day}. What you have now is kept in backups/before-restore.db.`) }
catch (e) { console.error((e as Error).message); process.exit(1) }
