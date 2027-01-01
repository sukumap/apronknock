import { APP_NAME, CONTACT_EMAIL } from '@cook/shared'
import type { PayMode, Role } from '@cook/shared'
import { view } from './bookings.ts'
import { cookProfile } from './cooks.ts'
import type { Db, Row } from './db.ts'
import { paymentsFor } from './payments.ts'
import { talk } from './talks.ts'

/** Everything the app holds about one person. Visits go through `view`, so nobody gets more about the other person than the app shows them. */
export function myData(db: Db, u: Row, payMode: PayMode) {
  const role = u.role as Role, client = role === 'client', c = client ? db.get('SELECT * FROM clients WHERE user_id=?', u.id)! : null, all = (sql: string) => db.all(sql, u.id)
  const visits = all(`SELECT id FROM bookings WHERE ${role}_id=? ORDER BY id`).map(({ id }) => {
    const { alternatives: _a, turn: _t, terms: _v, cookFace: _f, unread: _u, role: _r, replacement: _n, late: _l, ...b } = view(db, u.id, id, payMode)
    return b
  })
  return {
    about: {
      app: APP_NAME, madeAt: new Date().toISOString(),
      whatThisIs: 'A copy of what the app holds about you. Amounts that end in “Cents” are in cents.',
      notInHere: `Your password, which we can’t read ourselves. What other people told our team in private, and notes cooks keep for themselves. ${client ? '' : 'Your photos: each one has an id, and you can save them from your profile. '}If you have questions about these, write to ${CONTACT_EMAIL}.`,
    },
    account: { name: u.name, email: u.email, role, emailAlerts: !!u.alerts, phoneAlerts: JSON.parse(u.phone), inviteCode: u.invite, joinedThroughAnInvitation: u.invited_by !== null },
    profile: c ? { street: c.street, city: c.city, state: c.state, zip: c.zip, gettingIn: c.entry_notes, rememberedForRequests: c.household ? JSON.parse(c.household) : null } : (({ menu: _m, ...k }) => k)(cookProfile(db, u.id)),
    ...(client ? { favoriteCooks: all('SELECT u.id, u.name FROM favorites f JOIN users u ON u.id=f.cook_id WHERE f.client_id=?').map(f => f.id) } : {
      usualHours: all('SELECT weekday, hour FROM weekly_hours WHERE cook_id=? ORDER BY weekday, hour'), changedHours: all('SELECT slot, open FROM date_hours WHERE cook_id=? ORDER BY slot').map(h => ({ slot: h.slot, open: !!h.open })),
      kitchenNotes: all('SELECT client_id clientNumber, body, at FROM kitchen_notes WHERE cook_id=?'), visitsYouWereAskedToTakeOver: all('SELECT booking_id visit, status, at FROM asks WHERE cook_id=?'),
    }),
    visits, regularVisits: all(`SELECT base_id firstVisit, every everyWeeks, status FROM series WHERE ${role}_id=?`),
    questions: all(`SELECT id FROM talks WHERE ${role}_id=? ORDER BY id`).map(({ id }) => { const t = talk(db, u.id, id); return { id, with: t.with, messages: t.messages } }),
    payments: paymentsFor(db, u.id, role, payMode),
    reportsYouSent: all('SELECT booking_id visit, talk_id question, body, at, resolved FROM reports WHERE user_id=? ORDER BY id').map(r => ({ ...r, resolved: !!r.resolved })),
    alerts: all('SELECT text, at FROM notices WHERE user_id=? ORDER BY id'), emails: all('SELECT subject, body, at FROM emails WHERE user_id=? ORDER BY id'),
    waitlist: db.get('SELECT city, state, at FROM waitlist WHERE email=?', u.email) ?? null,
  }
}
