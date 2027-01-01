import { KEEP_DAYS, LATE_HOURS, OVERDUE_HOURS, eatBy, hourName, hoursUntil, localNow, slotDate, slotHour } from '@cook/shared'
import { publicName } from './cooks.ts'
import type { Db } from './db.ts'
import { tell, tellTeam } from './email.ts'

/** How many hours before a visit the two reminders go out. */
export const REMIND_HOURS = [24, 2] as const

/** Sends what has become due since the last time. Running it again sends nothing twice. */
export function remind(db: Db, at: Date = new Date()) {
  db.tx(() => {
    for (const b of db.all(`SELECT b.id, b.client_id, b.cook_id, b.slot, b.zone, b.hours, b.reminded, b.warned, b.in_at, b.out_at, c.name client, k.name cook FROM bookings b JOIN users c ON c.id=b.client_id JOIN users k ON k.id=b.cook_id WHERE b.status='booked'`)) {
      const left = hoursUntil(b.slot, b.zone, at), step = left <= 0 ? 0 : left <= REMIND_HOURS[1] ? 2 : left <= REMIND_HOURS[0] ? 1 : 0, path = `/visits/${b.id}`
      if (step > b.reminded) {
        const day = slotDate(b.slot) === slotDate(localNow(b.zone, at)) ? 'today' : 'tomorrow', when = `${day} at ${hourName(slotHour(b.slot))}`
        tell(db, b.client_id, 'reminders', `${publicName(b.cook)} comes ${when}${step === 1 ? '. Is everything on the list ready?' : ''}`, path)
        tell(db, b.cook_id, 'reminders', `You cook for ${publicName(b.client)} ${when}${step === 1 ? '. Check the list and the allergies' : ''}`, path)
        db.run('UPDATE bookings SET reminded=? WHERE id=?', step, b.id)
      }
      const worry = b.out_at ? 0 : -left > b.hours + OVERDUE_HOURS ? 2 : !b.in_at && -left > LATE_HOURS ? 1 : 0
      if (worry > b.warned) {
        tellTeam(db, worry === 1 ? `Nobody checked in for visit ${b.id}` : `Visit ${b.id} should be over, and nobody checked out`)
        db.run('UPDATE bookings SET warned=? WHERE id=?', worry, b.id)
      }
    }
    // From 9 in the morning on the last day.
    for (const b of db.all(`SELECT b.id, b.client_id, b.slot, b.zone, k.name cook FROM bookings b JOIN users k ON k.id=b.cook_id WHERE b.status='completed' AND b.reminded<3 AND b.slot>=?`, slotDate(localNow('Pacific/Honolulu', new Date(at.getTime() - (KEEP_DAYS + 1) * 86_400_000))))) {
      const now = localNow(b.zone, at)
      if (slotDate(now) !== eatBy(b.slot) || slotHour(now) < 9) continue
      tell(db, b.client_id, 'reminders', `Today is the last day to eat the food from your visit with ${publicName(b.cook)}`, `/visits/${b.id}`)
      db.run('UPDATE bookings SET reminded=3 WHERE id=?', b.id)
    }
    db.run("DELETE FROM notices WHERE at<datetime('now','-90 days')")
  })
}
