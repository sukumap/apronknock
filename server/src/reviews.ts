import type { TeamFeedback, TeamReview } from '@cook/shared'
import { publicName } from './cooks.ts'
import type { Db } from './db.ts'
import { alertOther } from './email.ts'
import { must } from './errors.ts'
import { log } from './log.ts'

/** All reviews for the team, with those that someone has to look at first. */
export const teamReviews = (db: Db): TeamReview[] =>
  db.all(`SELECT r.*, k.name cook, u.name who FROM reviews r JOIN bookings b ON b.id=r.booking_id JOIN users u ON u.id=b.client_id JOIN users k ON k.id=r.cook_id
      ORDER BY r.looked='open' DESC, r.hidden<>'' DESC, r.at DESC, r.booking_id DESC LIMIT 200`)
    .map(r => ({ id: r.booking_id, cook: r.cook, by: publicName(r.who), at: r.at.slice(0, 10), stars: r.stars, body: r.body, reply: r.reply, hidden: r.hidden, looked: r.looked, ask: r.ask }))

/** What cooks told the team about their visits. Visits that went well come last. */
export const teamFeedback = (db: Db): TeamFeedback[] =>
  db.all(`SELECT f.*, k.name cook, k.email, u.name client FROM visit_feedback f JOIN bookings b ON b.id=f.booking_id JOIN users u ON u.id=b.client_id JOIN users k ON k.id=b.cook_id
      ORDER BY f.went='good', f.at DESC, f.booking_id DESC LIMIT 200`)
    .map(f => ({ id: f.booking_id, cook: f.cook, cookEmail: f.email, client: f.client, at: f.at.slice(0, 10), went: f.went, body: f.body }))

/** Hides a review for one of the allowed reasons, or with an empty reason lets everyone read it. */
export function decideReview(db: Db, by: number, id: number, hidden: string) {
  db.tx(() => {
    const r = db.get('SELECT hidden, looked, cook_id FROM reviews WHERE booking_id=?', id)
    must(r, 'That review is gone.', 404)
    db.run("UPDATE reviews SET hidden=?, looked='done' WHERE booking_id=?", hidden, id)
    log(db, by, r.hidden === hidden ? 'reviewKept' : hidden ? 'reviewHidden' : 'reviewShown', { user: r.cook_id, booking: id, detail: hidden })
    if (!!r.hidden !== !!hidden) alertOther(db, id, 'cook', hidden ? 'reviewHidden' : 'reviewShown', '')
    if (r.looked === 'open' && !r.hidden && !hidden) alertOther(db, id, 'client', 'reviewKept', '')
  })
}
