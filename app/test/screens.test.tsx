import { BASE_UTENSILS, addDays, localNow, slotDate } from '@cook/shared'
import type { Booking, CookPage, Me, VisitCosts } from '@cook/shared'
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'

/** Draws the real screens with the phone version of React Native, on both iOS and Android settings. */
const slot = `${addDays(slotDate(localNow('America/New_York')), 3)}T09`
const cook: Me = { id: 2, role: 'cook', name: 'Rosa Marín', email: 'rosa@example.com', alerts: true, phone: ['visits'], cook: { zip: '48083', radius: 25, mileTenths: 765, extraCents: 0, city: 'Troy', state: 'MI', zone: 'America/New_York', cuisines: ['Mexican'], cuisine: '', face: null, diets: ['Vegan'], paused: false, replies: ['I can do that.'], menu: [], bio: 'Rice.', rateCents: 3800, years: 9, travel: '', dishes: [{ id: 1, name: 'Black beans and rice', photo: 'abc', ingredients: ['Rice'], utensils: [] }],
  screening: { profileReady: true, certIssuer: 'A', certNumber: '1', certExpires: '2030-01-01', certVerified: true, interviewPassed: true, consentName: 'R', consentAt: 'x', consentVersion: '1', check: 'clear', checkDate: '2026-12-01', suspended: false, listed: true } } }
const booking: Booking = { id: 7, status: 'planning', with: 'Sam T.', slot, offered: [slot], counter: null, city: 'Royal Oak', state: 'MI', unread: 0, turn: { who: 'cook', text: 'Check the list and agree to it', step: 'supplies' },
  role: 'cook', clientName: 'Sam T.', cookName: 'Rosa M.', cookId: 2, people: 4, allergens: ['Peanuts'], avoid: '', hasAllergy: true, needsHidden: false, stopped: false, rateCents: 3800, hours: 3, zone: 'America/New_York', street: null, entryNotes: null, review: null, totalCents: 11400, payMode: 'practice', payment: null, tip: null, late: null, move: null,
  dishes: [{ id: 1, key: null, name: 'Black beans and rice', photo: null, ingredients: ['Kidney beans', 'Rice'], servings: 4, by: 'client', agreed: true }], agreed: { client: false, cook: false }, terms: 3, checks: [], alternatives: [], cookFace: null, cookCheckedOn: '2026-12-01', arrival: null, regular: null, every: null, group: null,
  items: [{ id: 1, kind: 'ingredient', name: 'Rice', qty: '1 lb', owner: 'client', locked: false, state: '' }, ...BASE_UTENSILS.map((u, i) => ({ id: i + 2, kind: 'utensil' as const, name: u.name, qty: '', owner: u.owner, locked: !!u.touchesFood, state: '' as const }))],
  replacement: null, kitchenNote: '', feedback: null, messages: [{ id: 1, by: 'client', body: 'Mild, please.', at: '2027-01-01T00:00:00Z' }] }
const page: CookPage = { id: 2, name: 'Rosa M.', radius: 25, miles: 4, city: 'Troy', state: 'MI', cuisines: ['Mexican'], bio: '', rateCents: 3800, years: 9, travel: '', nextOpen: slot, sample: [], dishCount: 0, rating: null, face: null, diets: ['Vegan'], checkedOn: '2026-12-01', foodCertificate: true, paused: false, zone: 'America/New_York', dates: [slotDate(slot)], open: [slot], fits: { 2: [slot], 3: [slot], 4: [] }, menu: [], reviews: [] }
const hours = { weekly: [{ weekday: 1, hour: 9 }], dates: [slotDate(slot)], open: [slot], taken: [] }
const costs: VisitCosts = { miles: 5, minutes: 13, earnCents: 11400, carCents: 765, extraCents: 0, taxCents: 1503, keepCents: 9132, hourCents: 2660, mileTenths: 765, weather: [{ slot, state: 'known', text: 'Heavy Snow, 28°F', delay: 8, warning: 'Ice or heavy snow.' }] }
const calls: { path: string; body: unknown }[] = []

beforeEach(() => {
  calls.length = 0
  globalThis.fetch = jest.fn(async (url: string, o: RequestInit = {}) => {
    const path = url.replace(/^.*\/api/, '')
    if (o.method !== 'GET') calls.push({ path, body: JSON.parse(String(o.body)) })
    const data = path === '/me' || path === '/me/cook' ? cook : path === '/me/cook/photo' ? { id: 'new-photo' } : path === '/bookings' ? [booking] : path === '/bookings/7/costs' ? costs : path.startsWith('/bookings/7') ? (path.endsWith('agreeList') ? { ...booking, agreed: { client: false, cook: true } } : booking) : path === '/me/cook/hours' ? hours : path === '/me/emails' ? { practice: true, emails: [{ id: 1, subject: 'Sam T. sent you a message', at: '2027-01-01T00:00:00Z' }] } : path === '/me/cook/preview' ? page : path === '/me/payments' ? { mode: 'practice', methods: [], payments: [] } : []
    return { ok: true, status: 200, json: async () => data }
  }) as unknown as typeof fetch
})

test('a cook opens a visit, agrees to the list and reads messages', async () => {
  await renderRouter('./src/app', { initialUrl: '/visits/7' })
  await waitFor(() => expect(screen.getByText('Visit with Sam T.')).toBeOnTheScreen())
  expect(screen.getByText('Your turn: check the list and agree to it')).toBeOnTheScreen()
  await fireEvent.press(screen.getByText('Agree to this list'))
  await waitFor(() => expect(screen.getByText('You agreed to this list.')).toBeOnTheScreen())
  expect(calls).toEqual([{ path: '/bookings/7/agreeList', body: { terms: 3, sure: false } }])
  await fireEvent.press(screen.getByText('Messages'))
  await waitFor(() => expect(screen.getByText('Mild, please.')).toBeOnTheScreen())
  await fireEvent.press(screen.getByText('Saved replies'))
  await fireEvent.press(screen.getByText('I can do that.'))
  expect(screen.getByLabelText('Message to Sam T.')).toHaveProp('value', 'I can do that.')
})

test('an ingredient the client avoids is added only after a second yes', async () => {
  await renderRouter('./src/app', { initialUrl: '/visits/7' })
  await waitFor(() => expect(screen.getByPlaceholderText('Add an ingredient')).toBeOnTheScreen())
  await fireEvent.changeText(screen.getByPlaceholderText('Add an ingredient'), 'Peanut butter')
  const before = calls.length
  await fireEvent.press(screen.getByLabelText('Add ingredient'))
  await waitFor(() => expect(screen.getByText('Peanut butter: may contain peanuts.')).toBeOnTheScreen())
  expect(calls).toHaveLength(before)
  await fireEvent.press(screen.getByText('Add it anyway'))
  await waitFor(() => expect(calls.at(-1)).toMatchObject({ path: '/bookings/7/addItem', body: { name: 'Peanut butter', sure: true } }))
})

test('a cook adds a photo of a dish', async () => {
  await renderRouter('./src/app', { initialUrl: '/profile' })
  await waitFor(() => expect(screen.getByText('Change photo')).toBeOnTheScreen())
  await fireEvent.press(screen.getByText('Change photo'))
  await waitFor(() => expect(screen.getByLabelText('Black beans and rice')).toHaveProp('source', expect.objectContaining({ uri: expect.stringMatching(/photos\/new-photo$/) })))
  await fireEvent.press(screen.getByText('Save profile'))
  await waitFor(() => expect(calls.at(-1)).toMatchObject({ path: '/me/cook', body: { dishes: [{ id: 1, photo: 'new-photo' }] } }))
  expect(calls[0]).toEqual({ path: '/me/cook/photo', body: { data: 'cGhvdG8=' } })
})

test.each([['/visits', 'Your visits'], ['/hours', 'Your open hours'], ['/profile', 'Your profile'], ['/approval', 'You are approved'], ['/account', 'Show 1 email'], ['/preview', 'This is your page as clients see it'], ['/cook-with-us', 'Before clients can find you'], ['/contact', 'Contact us'], ['/privacy', 'Who sees it'], ['/terms', 'Being fair'], ['/waitlist', 'No cook near you yet?'], ['/shopping/7', 'Shopping list'], ['/payments', 'Payments for your visits'], ['/how-it-works', 'If you want to cook'], ['/forgot', 'Forgot your password?'], ['/reset?token=abc', 'Choose a new password'], ['/benefits', 'If you love to cook'], ['/faq', 'Who buys the ingredients?']])('%s opens', async (url, title) => {
  await renderRouter('./src/app', { initialUrl: url })
  await waitFor(() => expect(screen.getByText(title)).toBeOnTheScreen())
  await act(async () => {})
})

test('a cook sees what a visit would leave them, with the weather', async () => {
  await renderRouter('./src/app', { initialUrl: '/visits/7' })
  await waitFor(() => expect(screen.getByText('Time')).toBeOnTheScreen())
  await fireEvent.press(screen.getByText('Time'))
  await waitFor(() => expect(screen.getByText('$91.32')).toBeOnTheScreen())
  expect(screen.getByText('That is $26.60 an hour, counting about 13 minutes of driving each way.')).toBeOnTheScreen()
  expect(screen.getByText('Ice or heavy snow.')).toBeOnTheScreen()
})
