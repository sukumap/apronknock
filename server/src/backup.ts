import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { Db } from './db.ts'

/** How many daily copies are kept next to the database. */
export const KEEP_BACKUPS = 14
export const backupDir = (path: string) => join(dirname(path), 'backups')
export const backups = (path: string) => (existsSync(backupDir(path)) ? readdirSync(backupDir(path)).filter(f => /^\d{4}-\d\d-\d\d\.db$/.test(f)).sort() : [])

/** Makes one complete copy for each day, while the app keeps running. Calling it again the same day does nothing. */
export function backup(db: Db, path: string, day = new Date().toISOString().slice(0, 10)): string | null {
  const dir = backupDir(path), to = join(dir, `${day}.db`), half = `${to}.part`
  if (existsSync(to)) return null
  mkdirSync(dir, { recursive: true, mode: 0o700 }); rmSync(half, { force: true })
  // Written under another name first, so a copy that was cut short never looks finished.
  db.run('VACUUM INTO ?', half); renameSync(half, to)
  for (const old of backups(path).slice(0, -KEEP_BACKUPS)) rmSync(join(dir, old))
  return to
}

/** Marks a copy to be put back. The server swaps it in the next time it starts, so nothing is replaced while in use. */
export function askRestore(path: string, day: string) {
  const from = join(backupDir(path), `${day}.db`)
  if (!existsSync(from)) throw new Error(`There is no copy from ${day}. You have: ${backups(path).map(f => f.slice(0, -3)).join(', ') || 'none'}.`)
  const db = new DatabaseSync(from), good = db.prepare('PRAGMA integrity_check').get()!.integrity_check === 'ok'
  if (good) { rmSync(`${path}.restore`, { force: true }); db.prepare('VACUUM INTO ?').run(`${path}.restore`) }
  db.close()
  if (!good) throw new Error(`The copy from ${day} is damaged. Try another one.`)
}
/** Call before opening the database. What was there until now is kept as "before-restore". */
export function finishRestore(path: string): boolean {
  if (!existsSync(`${path}.restore`)) return false
  mkdirSync(backupDir(path), { recursive: true, mode: 0o700 })
  for (const end of ['-wal', '-shm', '']) { const old = join(backupDir(path), `before-restore.db${end}`); rmSync(old, { force: true }); if (existsSync(path + end)) renameSync(path + end, old) }
  renameSync(`${path}.restore`, path)
  return true
}
