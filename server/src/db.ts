import { DatabaseSync } from 'node:sqlite'
import type { StatementSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

const SCHEMA = `
CREATE TABLE users(
  id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, pass TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('client','cook','admin')), name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, deleted INTEGER NOT NULL DEFAULT 0) STRICT;
CREATE TABLE sessions(
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL) STRICT;
CREATE TABLE clients(
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, street TEXT NOT NULL DEFAULT '', city TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT '', zip TEXT NOT NULL DEFAULT '', entry_notes TEXT NOT NULL DEFAULT '') STRICT;
CREATE TABLE cooks(
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  city TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT '', zone TEXT NOT NULL DEFAULT 'America/New_York',
  cuisine TEXT NOT NULL DEFAULT '', bio TEXT NOT NULL DEFAULT '', rate_cents INTEGER NOT NULL DEFAULT 0,
  years INTEGER NOT NULL DEFAULT 0, travel TEXT NOT NULL DEFAULT '',
  cert_issuer TEXT NOT NULL DEFAULT '', cert_number TEXT NOT NULL DEFAULT '', cert_expires TEXT NOT NULL DEFAULT '',
  cert_verified INTEGER NOT NULL DEFAULT 0, interview_passed INTEGER NOT NULL DEFAULT 0,
  consent_name TEXT NOT NULL DEFAULT '', consent_at TEXT, consent_version TEXT NOT NULL DEFAULT '',
  check_status TEXT NOT NULL DEFAULT 'none', check_date TEXT, suspended INTEGER NOT NULL DEFAULT 0) STRICT;
CREATE TABLE dishes(
  id INTEGER PRIMARY KEY, cook_id INTEGER NOT NULL REFERENCES cooks(user_id) ON DELETE CASCADE, name TEXT NOT NULL,
  ingredients TEXT NOT NULL DEFAULT '[]', utensils TEXT NOT NULL DEFAULT '[]') STRICT;
CREATE TABLE weekly_hours(
  cook_id INTEGER NOT NULL REFERENCES cooks(user_id) ON DELETE CASCADE, weekday INTEGER NOT NULL, hour INTEGER NOT NULL,
  PRIMARY KEY(cook_id, weekday, hour)) STRICT;
CREATE TABLE date_hours(
  cook_id INTEGER NOT NULL REFERENCES cooks(user_id) ON DELETE CASCADE, slot TEXT NOT NULL, open INTEGER NOT NULL,
  PRIMARY KEY(cook_id, slot)) STRICT;
CREATE TABLE bookings(
  id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES users(id), cook_id INTEGER NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'requested', offered TEXT NOT NULL, counter TEXT, slot TEXT, zone TEXT NOT NULL,
  people INTEGER NOT NULL, allergens TEXT NOT NULL, avoid TEXT NOT NULL, has_allergy INTEGER NOT NULL,
  rate_cents INTEGER NOT NULL, hours INTEGER NOT NULL, city TEXT NOT NULL, state TEXT NOT NULL,
  street TEXT, entry_notes TEXT, client_ok INTEGER NOT NULL DEFAULT 0, cook_ok INTEGER NOT NULL DEFAULT 0,
  terms INTEGER NOT NULL DEFAULT 1, checks TEXT NOT NULL DEFAULT '[]',
  client_read INTEGER NOT NULL DEFAULT 0, cook_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP) STRICT;
CREATE UNIQUE INDEX one_visit_per_slot ON bookings(cook_id, slot) WHERE status IN ('planning','booked','completed');
CREATE INDEX bookings_client ON bookings(client_id);
CREATE INDEX bookings_cook ON bookings(cook_id);
CREATE TABLE booking_dishes(
  id INTEGER PRIMARY KEY, booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE, dish_id INTEGER, name TEXT NOT NULL,
  servings INTEGER NOT NULL, by_role TEXT NOT NULL, agreed INTEGER NOT NULL DEFAULT 0) STRICT;
CREATE TABLE items(
  id INTEGER PRIMARY KEY, booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE, kind TEXT NOT NULL,
  name TEXT NOT NULL COLLATE NOCASE, qty TEXT NOT NULL DEFAULT '', owner TEXT NOT NULL, locked INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL DEFAULT '', from_dishes TEXT NOT NULL DEFAULT '[]', UNIQUE(booking_id, name)) STRICT;
CREATE TABLE messages(
  id INTEGER PRIMARY KEY, booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE, by_role TEXT, body TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP) STRICT;
CREATE INDEX messages_booking ON messages(booking_id);
CREATE TABLE reports(
  id INTEGER PRIMARY KEY, booking_id INTEGER NOT NULL REFERENCES bookings(id), user_id INTEGER NOT NULL REFERENCES users(id),
  body TEXT NOT NULL, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, resolved INTEGER NOT NULL DEFAULT 0) STRICT;
`

const PHOTOS = `
CREATE TABLE photos(
  id TEXT PRIMARY KEY, cook_id INTEGER NOT NULL REFERENCES cooks(user_id) ON DELETE CASCADE, data BLOB NOT NULL) STRICT;
CREATE INDEX photos_cook ON photos(cook_id);
ALTER TABLE dishes ADD COLUMN photo TEXT;
`

const MENU = `
ALTER TABLE cooks ADD COLUMN cuisines TEXT NOT NULL DEFAULT '[]';
UPDATE cooks SET cuisines=json_array(cuisine), cuisine='' WHERE cuisine IN
  ('Mexican','Caribbean','American','Italian','French','Greek','Middle Eastern','African','Indian','Chinese','Japanese','Korean','Thai','Vietnamese');
ALTER TABLE booking_dishes ADD COLUMN menu TEXT;
CREATE TABLE reviews(
  booking_id INTEGER PRIMARY KEY REFERENCES bookings(id) ON DELETE CASCADE, cook_id INTEGER NOT NULL REFERENCES users(id),
  stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5), body TEXT NOT NULL DEFAULT '', at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP) STRICT;
CREATE INDEX reviews_cook ON reviews(cook_id);
`

const PAYMENTS = `
CREATE TABLE pay_methods(
  id INTEGER PRIMARY KEY AUTOINCREMENT, client_id INTEGER NOT NULL REFERENCES clients(user_id) ON DELETE CASCADE, kind TEXT NOT NULL, ref TEXT NOT NULL,
  UNIQUE(client_id, kind)) STRICT;
CREATE TABLE payments(
  booking_id INTEGER PRIMARY KEY REFERENCES bookings(id) ON DELETE CASCADE, client_id INTEGER NOT NULL REFERENCES users(id), cook_id INTEGER NOT NULL REFERENCES users(id),
  method_id INTEGER, method TEXT NOT NULL, cents INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('saved','due','paid','failed')),
  provider_ref TEXT, tries INTEGER NOT NULL DEFAULT 0, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP) STRICT;
CREATE INDEX payments_due ON payments(status);
`

const MORE = `
ALTER TABLE users ADD COLUMN alerts INTEGER NOT NULL DEFAULT 1;
ALTER TABLE cooks ADD COLUMN paused INTEGER NOT NULL DEFAULT 0;
ALTER TABLE cooks ADD COLUMN replies TEXT NOT NULL DEFAULT '[]';
ALTER TABLE cooks ADD COLUMN face TEXT;
ALTER TABLE cooks ADD COLUMN diets TEXT NOT NULL DEFAULT '[]';
ALTER TABLE clients ADD COLUMN household TEXT;
ALTER TABLE bookings ADD COLUMN move_slot TEXT;
ALTER TABLE bookings ADD COLUMN move_by TEXT;
ALTER TABLE bookings ADD COLUMN client_mailed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE bookings ADD COLUMN cook_mailed INTEGER NOT NULL DEFAULT 0;
CREATE TABLE favorites(
  client_id INTEGER NOT NULL REFERENCES clients(user_id) ON DELETE CASCADE, cook_id INTEGER NOT NULL REFERENCES cooks(user_id) ON DELETE CASCADE,
  PRIMARY KEY(client_id, cook_id)) STRICT;
CREATE TABLE emails(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, subject TEXT NOT NULL, body TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, sent INTEGER NOT NULL DEFAULT 0, tries INTEGER NOT NULL DEFAULT 0) STRICT;
CREATE INDEX emails_user ON emails(user_id);
`

const WAITLIST = `
CREATE TABLE waitlist(
  id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, city TEXT NOT NULL, state TEXT NOT NULL, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP) STRICT;
`

const SERIES = `
CREATE TABLE series(
  id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES users(id), cook_id INTEGER NOT NULL REFERENCES users(id),
  base_id INTEGER NOT NULL REFERENCES bookings(id), every INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'asked' CHECK(status IN ('asked','on','stopped')),
  slot TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP) STRICT;
CREATE UNIQUE INDEX one_series_per_pair ON series(client_id, cook_id) WHERE status IN ('asked','on');
ALTER TABLE bookings ADD COLUMN series_id INTEGER;
CREATE INDEX bookings_series ON bookings(series_id);
`

const TALKS = `
CREATE TABLE talks(
  id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES users(id), cook_id INTEGER NOT NULL REFERENCES users(id),
  client_read INTEGER NOT NULL DEFAULT 0, cook_read INTEGER NOT NULL DEFAULT 0, client_mailed INTEGER NOT NULL DEFAULT 0, cook_mailed INTEGER NOT NULL DEFAULT 0,
  at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(client_id, cook_id)) STRICT;
CREATE INDEX talks_cook ON talks(cook_id);
CREATE TABLE talk_messages(
  id INTEGER PRIMARY KEY, talk_id INTEGER NOT NULL REFERENCES talks(id) ON DELETE CASCADE, by_role TEXT NOT NULL, body TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP) STRICT;
CREATE INDEX talk_messages_talk ON talk_messages(talk_id);
CREATE TABLE reports_new(
  id INTEGER PRIMARY KEY, booking_id INTEGER REFERENCES bookings(id), talk_id INTEGER REFERENCES talks(id), user_id INTEGER NOT NULL REFERENCES users(id),
  body TEXT NOT NULL, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, resolved INTEGER NOT NULL DEFAULT 0) STRICT;
INSERT INTO reports_new(id,booking_id,user_id,body,at,resolved) SELECT id,booking_id,user_id,body,at,resolved FROM reports;
DROP TABLE reports;
ALTER TABLE reports_new RENAME TO reports;
CREATE TABLE resets(
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL) STRICT;
`

const PLACES = `
ALTER TABLE cooks ADD COLUMN zip TEXT NOT NULL DEFAULT '';
ALTER TABLE cooks ADD COLUMN radius INTEGER NOT NULL DEFAULT 0;
ALTER TABLE cooks ADD COLUMN mile_tenths INTEGER;
ALTER TABLE cooks ADD COLUMN extra_cents INTEGER NOT NULL DEFAULT 0;
ALTER TABLE bookings ADD COLUMN zip TEXT NOT NULL DEFAULT '';
UPDATE bookings SET zip=coalesce((SELECT zip FROM clients WHERE user_id=client_id),'');
`

const TOGETHER = `
ALTER TABLE bookings ADD COLUMN group_id INTEGER;
CREATE INDEX bookings_group ON bookings(group_id);
ALTER TABLE users ADD COLUMN invite TEXT;
ALTER TABLE users ADD COLUMN invited_by INTEGER REFERENCES users(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX users_invite ON users(invite);
`

const MODERATION = `
ALTER TABLE reviews ADD COLUMN hidden TEXT NOT NULL DEFAULT '';
ALTER TABLE reviews ADD COLUMN ask TEXT NOT NULL DEFAULT '';
ALTER TABLE reviews ADD COLUMN looked TEXT NOT NULL DEFAULT '';
ALTER TABLE reviews ADD COLUMN reply TEXT NOT NULL DEFAULT '';
`

const ARRIVAL = `
ALTER TABLE bookings ADD COLUMN door TEXT NOT NULL DEFAULT '';
ALTER TABLE bookings ADD COLUMN way_at TEXT;
ALTER TABLE bookings ADD COLUMN in_at TEXT;
ALTER TABLE bookings ADD COLUMN out_at TEXT;
`

const NOTICES = `
CREATE TABLE notices(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL, text TEXT NOT NULL, path TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, seen INTEGER NOT NULL DEFAULT 0, phone INTEGER NOT NULL DEFAULT 0) STRICT;
CREATE INDEX notices_user ON notices(user_id, seen);
ALTER TABLE users ADD COLUMN phone TEXT NOT NULL DEFAULT '["visits","messages","reminders"]';
ALTER TABLE bookings ADD COLUMN reminded INTEGER NOT NULL DEFAULT 0;
ALTER TABLE bookings ADD COLUMN warned INTEGER NOT NULL DEFAULT 0;
`

const LATE_AND_TIPS = `
ALTER TABLE bookings ADD COLUMN late_hours INTEGER NOT NULL DEFAULT 0;
ALTER TABLE bookings ADD COLUMN late_cents INTEGER NOT NULL DEFAULT 0;
ALTER TABLE bookings ADD COLUMN late_method INTEGER;
ALTER TABLE payments ADD COLUMN what TEXT NOT NULL DEFAULT 'visit';
CREATE TABLE tips(
  booking_id INTEGER PRIMARY KEY REFERENCES bookings(id) ON DELETE CASCADE, client_id INTEGER NOT NULL REFERENCES users(id), cook_id INTEGER NOT NULL REFERENCES users(id),
  method_id INTEGER, method TEXT NOT NULL, cents INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('due','paid','failed')),
  provider_ref TEXT, tries INTEGER NOT NULL DEFAULT 0, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP) STRICT;
`

/** What a person was reminded of once: 1 the cook has a request to answer, 2 the client can review the visit. */
const NUDGES = `ALTER TABLE bookings ADD COLUMN nudged INTEGER NOT NULL DEFAULT 0;`

/** What the team can do and who did it. `payments` is made again because its list of statuses can't be changed. */
const TEAM = `
ALTER TABLE users ADD COLUMN code_key TEXT;
ALTER TABLE users ADD COLUMN code_new TEXT;
ALTER TABLE users ADD COLUMN code_step INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN code_wrong INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN code_hour INTEGER NOT NULL DEFAULT 0;
CREATE TABLE backup_codes(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, code_hash TEXT NOT NULL, PRIMARY KEY(user_id, code_hash)) STRICT;
CREATE TABLE tickets(ticket_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL) STRICT;
CREATE TABLE team_log(
  id INTEGER PRIMARY KEY AUTOINCREMENT, by_id INTEGER NOT NULL REFERENCES users(id), action TEXT NOT NULL, user_id INTEGER REFERENCES users(id),
  booking_id INTEGER, detail TEXT NOT NULL DEFAULT '', cents INTEGER NOT NULL DEFAULT 0, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP) STRICT;
CREATE TRIGGER team_log_kept BEFORE DELETE ON team_log BEGIN SELECT RAISE(ABORT, 'The history can not be changed'); END;
CREATE TRIGGER team_log_same BEFORE UPDATE ON team_log BEGIN SELECT RAISE(ABORT, 'The history can not be changed'); END;
CREATE TABLE payments_new(
  booking_id INTEGER PRIMARY KEY REFERENCES bookings(id) ON DELETE CASCADE, client_id INTEGER NOT NULL REFERENCES users(id), cook_id INTEGER NOT NULL REFERENCES users(id),
  method_id INTEGER, method TEXT NOT NULL, cents INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('saved','due','paid','failed','waived')),
  provider_ref TEXT, tries INTEGER NOT NULL DEFAULT 0, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, what TEXT NOT NULL DEFAULT 'visit') STRICT;
INSERT INTO payments_new(booking_id,client_id,cook_id,method_id,method,cents,status,provider_ref,tries,at,what) SELECT booking_id,client_id,cook_id,method_id,method,cents,status,provider_ref,tries,at,what FROM payments;
DROP TABLE payments;
ALTER TABLE payments_new RENAME TO payments;
CREATE INDEX payments_due ON payments(status);
CREATE TABLE refunds(
  id INTEGER PRIMARY KEY, booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE, what TEXT NOT NULL CHECK(what IN ('visit','late','tip')), cents INTEGER NOT NULL CHECK(cents>0),
  payer TEXT NOT NULL CHECK(payer IN ('cook','us')), status TEXT NOT NULL DEFAULT 'due' CHECK(status IN ('due','paid','failed')), provider_ref TEXT, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP) STRICT;
CREATE INDEX refunds_booking ON refunds(booking_id);
`

/** Cooks who are asked to take over a cancelled visit, and what a cook writes down about a kitchen or tells the team. `next_id` is the visit that came instead, or 0 when the client wanted none. */
const REPLACE = `
ALTER TABLE bookings ADD COLUMN next_id INTEGER;
CREATE TABLE asks(
  booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE, cook_id INTEGER NOT NULL REFERENCES cooks(user_id) ON DELETE CASCADE, rate_cents INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'asked' CHECK(status IN ('asked','yes','no')), at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(booking_id, cook_id)) STRICT;
CREATE INDEX asks_cook ON asks(cook_id);
CREATE INDEX dishes_cook ON dishes(cook_id);
CREATE INDEX booking_dishes_booking ON booking_dishes(booking_id);
CREATE INDEX items_booking ON items(booking_id);
CREATE INDEX reports_booking ON reports(booking_id);
CREATE INDEX bookings_taken ON bookings(cook_id, slot, hours) WHERE status IN ('planning','booked');
CREATE INDEX bookings_open ON bookings(status) WHERE status IN ('requested','countered','planning','booked');
CREATE INDEX reviews_stars ON reviews(cook_id, hidden, stars);
CREATE TABLE kitchen_notes(
  cook_id INTEGER NOT NULL REFERENCES cooks(user_id) ON DELETE CASCADE, client_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, body TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(cook_id, client_id)) STRICT;
CREATE TABLE visit_feedback(
  booking_id INTEGER PRIMARY KEY REFERENCES bookings(id) ON DELETE CASCADE, went TEXT NOT NULL CHECK(went IN ('good','trouble','never')), body TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP) STRICT;
`

/** Add a new entry to change the database later. Never edit one that has been released. */
const MIGRATIONS = [SCHEMA, PHOTOS, MENU, PAYMENTS, MORE, WAITLIST, SERIES, TALKS, PLACES, TOGETHER, MODERATION, ARRIVAL, NOTICES, LATE_AND_TIPS, NUDGES, TEAM, REPLACE]

export type Row = Record<string, any>
export type Value = string | number | null | Uint8Array

export class Db {
  raw: DatabaseSync
  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
    this.raw = new DatabaseSync(path)
    this.raw.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000')
    const from = Number(this.get('PRAGMA user_version')!.user_version)
    for (let v = from; v < MIGRATIONS.length; v++) this.tx(() => {
      this.raw.exec(MIGRATIONS[v]!)
      this.raw.exec(`PRAGMA user_version=${v + 1}`)
    })
  }
  /** SQLite reads each statement once and keeps it. The texts come from the code and not from people, so there are only so many. */
  private ready = new Map<string, StatementSync>()
  private prepare(sql: string) { let s = this.ready.get(sql); if (!s) this.ready.set(sql, s = this.raw.prepare(sql)); return s }
  get(sql: string, ...v: Value[]): Row | undefined { return this.prepare(sql).get(...v) as Row | undefined }
  all(sql: string, ...v: Value[]): Row[] { return this.prepare(sql).all(...v) as Row[] }
  run(sql: string, ...v: Value[]) { return this.prepare(sql).run(...v) }
  insert(sql: string, ...v: Value[]) { return Number(this.run(sql, ...v).lastInsertRowid) }
  /** All or nothing. The callback must not be async. */
  tx<T>(work: () => T): T {
    this.raw.exec('BEGIN IMMEDIATE')
    try { const r = work(); this.raw.exec('COMMIT'); return r }
    catch (e) { this.raw.exec('ROLLBACK'); throw e }
  }
}
