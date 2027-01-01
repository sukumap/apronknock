import { APP_NAME, CONTACT_EMAIL, dollars, longSlot, serviceFee, slotDate, slotHour } from '@cook/shared'
import type { Booking } from '@cook/shared'

/** Saves a small text file from the website. */
export function saveFile(name: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type })), a = document.createElement('a')
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const esc = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')
/** A visit as a calendar file. The time has no time zone on purpose: a visit at 9 is at 9 on the clock in that kitchen. */
export function calendarFile(b: Booking, now = new Date()): string {
  const day = slotDate(b.slot!).replaceAll('-', ''), at = (h: number) => `${day}T${String(h).padStart(2, '0')}0000`, start = slotHour(b.slot!)
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ApronKnock//Visit//EN', 'BEGIN:VEVENT', `UID:visit-${b.id}@apronknock.com`, `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART:${at(start)}`, `DURATION:PT${b.hours}H`, `SUMMARY:${esc(b.role === 'cook' ? `Cook for ${b.with}` : `${b.with} cooks at your home`)}`, `LOCATION:${esc(b.street ?? `${b.city}, ${b.state}`)}`,
    `DESCRIPTION:${esc(`${longSlot(b.slot!, b.hours)}. ${b.dishes.map(d => d.name).join(', ')}`)}`, 'END:VEVENT', 'END:VCALENDAR']
  return lines.map(l => l.replace(/(.{70})(?=.)/gu, '$1\r\n ')).join('\r\n') + '\r\n'
}
/** What the client paid for one visit, as plain text. In practice mode it says so at the top, so nobody takes it for a real one. */
export function receipt(b: Booking, name: string): string {
  const cook = b.rateCents * b.hours, fee = serviceFee(cook), tip = b.tip?.status === 'paid' ? b.tip.cents : 0, back = (b.payment?.back ?? 0) + (b.tip?.back ?? 0)
  return [...(b.payMode === 'practice' ? ['PRACTICE MODE. This is not a real receipt, and no money was paid.', ''] : []), `${APP_NAME} receipt, visit ${b.id}`, `For: ${name}`, `Cook: ${b.cookName}`, longSlot(b.slot!, b.hours), `Dishes: ${b.dishes.map(d => d.name).join(', ')}`, '',
    `${b.hours} hours at ${dollars(b.rateCents)}: ${dollars(cook)}`, ...(fee ? [`Service fee: ${dollars(fee)}`] : []), ...(tip ? [`Tip: ${dollars(tip)}`] : []), `Total: ${dollars(cook + fee + tip)}`, ...(back ? [`Given back: ${dollars(back)}`, `You paid: ${dollars(cook + fee + tip - back)}`] : []), `Paid with: ${b.payment!.method}`, '', `Groceries are not included. Questions: ${CONTACT_EMAIL}`].join('\n')
}
/** Rows for a spreadsheet. A cell that looks like a formula gets a quote in front, so that it stays text. */
export const csv = (rows: (string | number)[][]) => '\uFEFF' + rows.map(r => r.map(x => { const s = typeof x === 'string' && /^[=+\-@\t\r]/.test(x) ? `'${x}` : String(x); return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s }).join(',')).join('\r\n') + '\r\n'
