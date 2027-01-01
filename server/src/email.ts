import { APP_NAME, other } from '@cook/shared'
import type { NoticeKind, Role } from '@cook/shared'
import type { Db } from './db.ts'

/** Hands a message to an email company. It must throw when the message wasn't accepted, so it is tried again. */
export interface Mailer { send(m: { to: string; subject: string; text: string }): Promise<void> }

export const PUBLIC_URL = (process.env.PUBLIC_URL ?? 'http://localhost:3000').replace(/\/$/, '')
/** What each step tells the other person. Steps that aren't here send nothing. */
const EVENTS: Record<string, (who: string) => string> = {
  request: w => `${w} sent you a new request`, accept: w => `${w} chose a time for your visit`, counter: w => `${w} suggests another time`,
  acceptCounter: w => `${w} accepted the time you suggested`, refuseCounter: w => `${w} can’t make the time you suggested`, decline: w => `${w} can’t take your visit`,
  cancel: w => `${w} cancelled your visit`, book: w => `${w} booked the visit`, complete: w => `Your visit with ${w} is finished`,
  onWay: w => `${w} is on the way to you`, arrive: w => `${w} arrived`, leave: w => `${w} left. Your food is in the fridge`,
  tip: w => `${w} left you a tip`, payFailed: w => `Your payment for the visit with ${w} didn’t go through. Choose another way to pay`, tipFailed: w => `Your tip for ${w} didn’t go through`,
  noAnswer: w => `${w} didn’t answer your request in time. You can ask another cook`, notBooked: w => `Your visit with ${w} wasn’t booked before its time came`, tooLate: w => `The times ${w} offered you have passed`,
  taken: () => 'Another cook took a visit you were asked for',
  move: w => `${w} wants to move your visit`, acceptMove: w => `${w} agreed to the new time`, refuseMove: w => `Your visit with ${w} stays at the same time`, review: w => `${w} left you a review`, replyReview: w => `${w} answered your review`,
  reviewHidden: () => 'Our team hid your review. Open the visit to see why', reviewShown: () => 'Your review can be read by everyone again', reviewKept: () => 'Our team looked at a review you asked about, and it stays',
  refunded: m => `You get ${m} back from a visit`, waived: () => 'Our team cancelled your late fee', refundFromCook: m => `${m} was taken off your pay, because the client got money back`, waivedForCook: () => 'Our team cancelled a late fee that was meant for you',
  regular: w => `${w} asks for regular visits`, agreeRegular: w => `${w} agreed to your regular visits`, stopRegular: w => `${w} said no to regular visits, or ended them`,
  regularBooked: when => `Your regular visit on ${when} is booked`, regularWaiting: when => `Your regular visit on ${when} is ready to book`, regularSkipped: when => `There is no regular visit on ${when}`,
}
/** These send one email, then nothing more until the person has opened the visit. */
const QUIET: Record<string, (who: string) => string> = {
  message: w => `${w} sent you a message`, addDish: w => `${w} suggested a dish`, agreeList: w => `${w} agreed to the list of who brings what`,
}

/**
 * Tells someone about something: on the Alerts page, on their phone and by email, as far as they want that.
 * A real phone alert needs the apps in the app stores. Until then `phone` only marks what would have been sent.
 * The text can show on a locked screen, so it never says what a message or an allergy is about.
 */
export function tell(db: Db, userId: number, kind: NoticeKind, text: string, path: string) {
  const u = db.get('SELECT alerts, phone FROM users WHERE id=? AND deleted=0', userId)
  if (!u) return
  db.run('INSERT INTO notices(user_id,kind,text,path,phone) VALUES(?,?,?,?,?)', userId, kind, text, path, Number((JSON.parse(u.phone) as string[]).includes(kind)))
  if (u.alerts) db.run('INSERT INTO emails(user_id,subject,body) VALUES(?,?,?)', userId, text, `${text}.\n\nOpen it: ${PUBLIC_URL}${path}\n\nYou can turn these emails off on your ${APP_NAME} account page.`)
}
/** Tells everyone in the team. */
export const tellTeam = (db: Db, text: string) => { for (const u of db.all("SELECT id FROM users WHERE role='admin' AND deleted=0")) tell(db, u.id, 'visits', text, '/admin') }

/** Tells the other person in a visit. It never repeats what was written in the app. */
export function alertOther(db: Db, bookingId: number, by: Role, action: string, who: string) {
  const to = other(by), b = db.get(`SELECT ${to}_id id, ${to}_read seen, ${to}_mailed mailed, (SELECT max(id) FROM messages WHERE booking_id=?1) last FROM bookings WHERE id=?1`, bookingId)!
  const text = EVENTS[action] ?? (b.mailed > b.seen ? undefined : QUIET[action])
  if (!text) return
  tell(db, b.id, action === 'message' ? 'messages' : 'visits', text(who), `/visits/${bookingId}`)
  db.run(`UPDATE bookings SET ${to}_mailed=? WHERE id=?`, b.last ?? 0, bookingId)
}

/** One email for the first question or answer, then nothing more until the person has opened it. */
export function alertTalk(db: Db, talkId: number, by: Role, who: string) {
  const to = other(by), t = db.get(`SELECT ${to}_id id, ${to}_read seen, ${to}_mailed mailed, (SELECT max(id) FROM talk_messages WHERE talk_id=?1) last FROM talks WHERE id=?1`, talkId)!
  if (t.mailed > t.seen) return
  tell(db, t.id, 'messages', by === 'client' ? `${who} asked you a question` : `${who} answered your question`, `/questions/${talkId}`)
  db.run(`UPDATE talks SET ${to}_mailed=? WHERE id=?`, t.last, talkId)
}

let running: Promise<void> | null = null
/** Sends what is waiting, but nothing older than a day, so nobody gets a pile of old news when an email company is connected. Without an email company the emails stay in the list on the account page. */
export function sendWaiting(db: Db, mailer: Mailer): Promise<void> {
  running ??= (async () => {
    for (const m of db.all(`SELECT e.*, u.email FROM emails e JOIN users u ON u.id=e.user_id WHERE e.sent=0 AND e.tries<5 AND e.at>datetime('now','-1 day') AND u.deleted=0 ORDER BY e.id LIMIT 50`)) {
      const ok = await mailer.send({ to: m.email, subject: m.subject, text: m.body }).then(() => true, () => false)
      db.run('UPDATE emails SET sent=?, tries=tries+1 WHERE id=?', Number(ok), m.id)
    }
  })().finally(() => { running = null })
  return running
}
