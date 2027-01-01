import { CHECK_WORDS, dollars, hideReason, refundReason } from '@cook/shared'
import type { LogKind, LogLine } from '@cook/shared'
import type { Db } from './db.ts'

/** What the team did. The words are made when somebody reads the list, so a person who deleted their account isn't named. */
interface Entry { /** A cook or client it was about. */ user?: number; booking?: number; /** A key or a short note, never a message, an address or an allergy. */ detail?: string; cents?: number }
type Action = keyof typeof WORDS
const WORDS = {
  cert: ['cooks', (d, who) => (d === '1' ? `Checked the certificate of ${who}` : `Took back the certificate check of ${who}`)],
  interview: ['cooks', (d, who) => (d === '1' ? `Passed ${who} for the interview and trial cook` : `Took back the interview of ${who}`)],
  check: ['cooks', (d, who) => `Set the background check of ${who} to “${CHECK_WORDS[d as keyof typeof CHECK_WORDS] ?? d}”`],
  pause: ['cooks', (d, who) => (d === '1' ? `Paused ${who}` : `Let clients find ${who} again`)],
  reviewHidden: ['reviews', (d, who) => `Hid a review about ${who}: ${hideReason(d).toLowerCase()}`],
  reviewShown: ['reviews', (_d, who) => `Showed a hidden review about ${who} again`],
  reviewKept: ['reviews', (_d, who) => `Looked at a review about ${who} and left it as it was`],
  refund: ['money', (d, who, cents) => { const [what, from, why] = d.split(' '); return `Gave ${dollars(cents)} back to ${who} for the ${what === 'tip' ? 'tip' : what === 'late' ? 'late fee' : 'visit'}, ${from === 'cook' ? 'taken off the cook’s pay' : 'paid by us'}: ${refundReason(why!).toLowerCase()}` }],
  waive: ['money', (d, who, cents) => `Cancelled the late fee of ${dollars(cents)} for ${who}: ${refundReason(d).toLowerCase()}`],
  report: ['other', (_d, who) => `Marked a report from ${who} as dealt with`],
  waitlist: ['other', d => `Took someone in ${d} off the waitlist`],
  codeOn: ['signin', () => 'Turned on the second sign-in code'],
  codeOff: ['signin', () => 'Turned off the second sign-in code'],
  codeBackups: ['signin', () => 'Made new backup codes'],
  codeBackup: ['signin', () => 'Signed in with a backup code'],
  codeLost: ['signin', () => 'Lost their phone. The second code was removed on the server itself'],
  account: ['signin', d => (d === 'new' ? 'Got a team account, made on the server itself' : 'Got a new password, set on the server itself')],
} satisfies Record<string, [LogKind, (detail: string, who: string, cents: number) => string]>

export const log = (db: Db, by: number, action: Action, e: Entry = {}) =>
  db.run('INSERT INTO team_log(by_id,action,user_id,booking_id,detail,cents) VALUES(?,?,?,?,?,?)', by, action, e.user ?? null, e.booking ?? null, e.detail ?? '', e.cents ?? 0)

const PAGE = 100
/** The newest first. `before` is the last line of the page that was read already. */
export const history = (db: Db, before?: number): LogLine[] =>
  db.all(`SELECT l.*, t.email, u.name who FROM team_log l JOIN users t ON t.id=l.by_id LEFT JOIN users u ON u.id=l.user_id WHERE l.id<? ORDER BY l.id DESC LIMIT ${PAGE}`, before ?? Number.MAX_SAFE_INTEGER)
    .map(l => { const [kind, words] = WORDS[l.action as Action]; return { id: l.id, kind, by: l.email, text: words(l.detail, l.who ?? '', l.cents), bookingId: l.booking_id, at: `${l.at.replace(' ', 'T')}Z` } })
