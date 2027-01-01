import assert from 'node:assert/strict'
import { existsSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { KEEP_BACKUPS, askRestore, backup, backups, finishRestore } from '../src/backup.ts'
import { Db } from '../src/db.ts'

test('the data is copied once a day, and a copy can be put back', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'data-')), 'app.db'), add = (db: Db, email: string) => db.run("INSERT INTO waitlist(email,city,state) VALUES(?,'Troy','MI')", email), count = (db: Db) => db.get('SELECT count(*) n FROM waitlist')!.n
  let db = new Db(path)
  add(db, 'a@example.com')
  assert.ok(backup(db, path, '2027-01-01'))
  add(db, 'b@example.com')
  assert.equal(backup(db, path, '2027-01-01'), null, 'only one a day')
  assert.throws(() => askRestore(path, '2026-01-01'), /There is no copy from 2026-01-01. You have: 2027-01-01/)
  assert.equal(finishRestore(path), false)
  askRestore(path, '2027-01-01')
  assert.equal(count(db), 2, 'nothing changes while the server runs')
  db.raw.close()
  assert.equal(finishRestore(path), true)
  db = new Db(path)
  assert.equal(count(db), 1)
  assert.ok(existsSync(join(path, '../backups/before-restore.db')))
  for (let d = 2; d <= 20; d++) backup(db, path, `2027-01-${String(d).padStart(2, '0')}`)
  assert.equal(backups(path).length, KEEP_BACKUPS)
  assert.equal(backups(path).at(-1), '2027-01-20.db')
  db.raw.close()
})
