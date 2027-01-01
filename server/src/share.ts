import { APP_NAME, CUISINES } from '@cook/shared'
import { cookPage } from './cooks.ts'
import type { Db } from './db.ts'

interface Card { title: string; text: string; image: string; alt: string }
const HOME: Card = { title: `${APP_NAME}: a cook who comes to your home`, text: 'Book a cook who comes to your home, cooks the dishes you agreed on, and leaves them in your fridge for the next two days.', image: '/share.jpg', alt: 'Home-cooked dishes' }
const PAGES: Record<string, Partial<Card>> = {
  '/cooks': { title: `Find a cook | ${APP_NAME}`, text: `Cooks for ${CUISINES.length} cuisines who come to your home. See their menus, prices and reviews.` },
  '/how-it-works': { title: `How it works | ${APP_NAME}` },
  '/benefits': { title: `Benefits for clients and cooks | ${APP_NAME}`, text: 'Home-cooked food without the work for you. Your own price and hours for the cook.' },
  '/faq': { title: `Questions and answers | ${APP_NAME}`, text: 'Booking, food, safety and paying, answered.' },
  '/cook-with-us': { title: `Cook with us | ${APP_NAME}`, text: 'Get paid to cook in people’s homes. You set your price and your hours, and we pay for the background check.' },
  '/waitlist': { title: `Join the waitlist | ${APP_NAME}`, text: 'Leave your email and we will write when there are cooks near you.' },
}
const and = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] ?? 'Home')
const cut = (t: string, max: number) => (t.length <= max ? t : `${t.slice(0, max).replace(/\s+\S*$/, '')}…`)

/** What a link shows when it is shared. A cook who isn't listed gets the general one, so nothing leaks. */
export function cardFor(db: Db, path: string): Card {
  const id = /^\/cooks\/(\d{1,9})\/?$/.exec(path)?.[1], k = id ? cookPage(db, Number(id)) : null
  if (!k) return { ...HOME, ...PAGES[path.replace(/(.)\/$/, '$1')] }
  const dish = k.sample.find(d => d.photo), photo = dish?.photo ?? k.face
  const stars = k.rating ? `${k.rating.stars.toFixed(1)} out of 5 stars from ${k.rating.count} review${k.rating.count === 1 ? '' : 's'}. ` : ''
  return {
    title: `${k.name}, ${and(k.cuisines)} cook in ${k.city}, ${k.state} | ${APP_NAME}`,
    text: cut(`${stars}${k.bio}`.trim() || HOME.text, 200),
    image: photo ? `/api/photos/${photo}` : HOME.image, alt: dish?.name ?? (photo ? `Photo of ${k.name}` : HOME.alt),
  }
}

const esc = (t: string) => t.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
/** Puts the card into the page. Apps such as WhatsApp read it without running the page's scripts. */
export function withCard(html: string, c: Card, base: string, path: string): string {
  const og = (k: string, v: string) => `<meta property="og:${k}" content="${esc(v)}"/>`
  const tags = [`<title>${esc(c.title)}</title>`, `<meta name="description" content="${esc(c.text)}"/>`, og('type', 'website'), og('site_name', APP_NAME), og('title', c.title), og('description', c.text),
    og('url', base + path), og('image', base + c.image), og('image:alt', c.alt), '<meta name="twitter:card" content="summary_large_image"/>'].join('')
  // A function, because "$" in someone's text would mean something in a replacement string.
  return html.replace(/<title>.*?<\/title>/s, () => tags)
}
