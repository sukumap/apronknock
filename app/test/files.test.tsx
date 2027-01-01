import type { Booking } from '@cook/shared'
import { calendarFile, csv, receipt } from '../src/lib/files'

test('a visit becomes a calendar entry at the time on the kitchen clock', () => {
  const b = { id: 7, role: 'client', with: 'Rosa M.', slot: '2027-01-09T13', hours: 3, street: '1 Sample Street, Troy, MI 48084', city: 'Troy', state: 'MI', dishes: [{ name: 'Tacos' }, { name: 'Beans; rice' }] } as unknown as Booking
  const f = calendarFile(b, new Date('2027-01-01T10:20:30.123Z'))
  expect(f).toContain('DTSTART:20270109T130000\r\nDURATION:PT3H\r\n')
  expect(f).toContain('DTSTAMP:20270101T102030Z\r\n')
  expect(f).toContain('LOCATION:1 Sample Street\\, Troy\\, MI 48084\r\n')
  expect(f.replace(/\r\n /g, '')).toContain('Tacos\\, Beans\\; rice')
  expect(f.split('\r\n').every(l => l.length <= 75)).toBe(true)
})
test('spreadsheet cells keep commas and never start a formula', () => {
  expect(csv([['a,b', 'say "hi"', '=1+1', -5]])).toBe('\uFEFF"a,b","say ""hi""",\'=1+1,-5\r\n')
})
test('a receipt adds the tip, and says when it is only practice', () => {
  const b = { id: 7, rateCents: 3800, hours: 3, cookName: 'Rosa M.', slot: '2027-01-09T13', dishes: [{ name: 'Tacos' }], payMode: 'practice', payment: { method: 'Credit or debit card' }, tip: { cents: 1500, status: 'paid' } } as unknown as Booking
  const t = receipt(b, 'Sam Taylor')
  expect(t).toMatch(/^PRACTICE MODE/)
  expect(t).toContain('Total: $129\n')
  expect(receipt({ ...b, payMode: 'live', tip: { cents: 1500, status: 'failed' } } as unknown as Booking, 'Sam')).toContain('Total: $114\n')
})
