import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { menuPhoto } from '@cook/shared'
import type { Db } from './db.ts'
import { must } from './errors.ts'

export const MAX_PHOTO_BYTES = 1_500_000
const MAX_PER_COOK = 80

/** Removes the hidden details phones add to a photo, such as where it was taken. Returns null for anything that isn't a JPEG. */
export function cleanJpeg(b: Uint8Array): Uint8Array | null {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null
  const keep = [b.subarray(0, 2)]
  for (let i = 2; i + 4 <= b.length;) {
    if (b[i] !== 0xff) return null
    const kind = b[i + 1]!, end = i + 2 + (b[i + 2]! << 8 | b[i + 3]!)
    // The picture itself starts here and runs to the end of the file.
    if (kind === 0xda) return Buffer.concat([...keep, b.subarray(i)])
    if (end <= i + 3 || end > b.length) return null
    // APP1 to APP15 and comments hold extra details. APP2 is the color profile and APP14 is needed to decode some files.
    const extra = (kind >= 0xe1 && kind <= 0xef && kind !== 0xe2 && kind !== 0xee) || kind === 0xfe
    if (!extra) keep.push(b.subarray(i, end))
    i = end
  }
  return null
}

export function savePhoto(db: Db, cookId: number, data: Uint8Array): string {
  must(data.length <= MAX_PHOTO_BYTES, 'That photo is too large.', 413)
  const clean = cleanJpeg(data)
  must(clean, 'That file isn’t a photo we can use.')
  must(db.get('SELECT count(*) n FROM photos WHERE cook_id=?', cookId)!.n < MAX_PER_COOK, 'You have too many photos waiting. Save your profile first.', 409)
  const id = randomBytes(12).toString('base64url')
  db.run('INSERT INTO photos(id,cook_id,data) VALUES(?,?,?)', id, cookId, clean)
  return id
}
const menuFiles = new Map<string, Uint8Array>()
/** A photo from the shared menu. It is kept in memory after the first time. */
function readMenuPhoto(key: string) {
  const file = resolve(import.meta.dirname, `../../app/assets/dishes/${key}.jpg`)
  if (!menuFiles.has(key) && existsSync(file)) menuFiles.set(key, readFileSync(file))
  return menuFiles.get(key)
}
export const readPhoto = (db: Db, id: string): Uint8Array | undefined => {
  const key = menuPhoto(id)
  return key ? readMenuPhoto(key) : db.get('SELECT data FROM photos WHERE id=?', id)?.data
}
/** Photos that were replaced, or added but never saved with a dish. */
export const dropUnused = (db: Db, cookId: number) =>
  db.run('DELETE FROM photos WHERE cook_id=?1 AND id NOT IN (SELECT photo FROM dishes WHERE cook_id=?1 AND photo IS NOT NULL) AND id IS NOT (SELECT face FROM cooks WHERE user_id=?1)', cookId)
