import { APP_NAME, CUISINES, IDEAS, MENU, citySlug, dollars, slug } from '@cook/shared'
import type { CookCard } from '@cook/shared'
import { cookPage, findCooks } from './cooks.ts'
import type { Db } from './db.ts'

interface Card { title: string; text: string; image: string; alt: string }
const HOME: Card = { title: `${APP_NAME}: a cook who comes to your home`, text: 'Book a cook who comes to your home, cooks the dishes you agreed on, and leaves them in your fridge for the next two days.', image: '/share.jpg', alt: 'Home-cooked dishes' }
const PAGES: Record<string, Partial<Card>> = {
  '/cooks': { title: `Find a cook | ${APP_NAME}`, text: `Cooks for ${CUISINES.length} cuisines who come to your home. See their menus, prices and reviews.` },
  '/ideas': { title: `Meal ideas | ${APP_NAME}`, text: `${IDEAS.length} sets of dishes that go together and keep for two days, such as “${IDEAS[0]!.name}”.` },
  '/how-it-works': { title: `How it works | ${APP_NAME}` },
  '/benefits': { title: `Benefits for clients and cooks | ${APP_NAME}`, text: 'Home-cooked food without the work for you. Your own price and hours for the cook.' },
  '/faq': { title: `Questions and answers | ${APP_NAME}`, text: 'Booking, food, safety and paying, answered.' },
  '/cook-with-us': { title: `Cook with us | ${APP_NAME}`, text: 'Get paid to cook in people’s homes. You set your price and your hours, and we pay for the background check.' },
  '/waitlist': { title: `Join the waitlist | ${APP_NAME}`, text: 'Leave your email and we will write when there are cooks near you.' },
}
const and = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] ?? 'Home')
const cut = (t: string, max: number) => (t.length <= max ? t : `${t.slice(0, max).replace(/\s+\S*$/, '')}…`)

const esc = (t: string) => t.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const link = (to: string, t: string) => `<a href="${to}">${esc(t)}</a>`, items = (l: string[]) => `<ul>${l.map(x => `<li>${x}</li>`).join('')}</ul>`
const cookLine = (k: CookCard) => `${link(`/cooks/${k.id}`, k.name)}, ${esc(`${and(k.cuisines)} cooking in ${k.city}, ${k.state}, ${dollars(k.rateCents)} an hour`)}`
const about = (c: Card, more = '') => `<h1>${esc(c.title.split(' | ')[0]!)}</h1><p>${esc(c.text)}</p>${more}`
const cities = (l: CookCard[]) => [...new Map(l.map(k => [citySlug(k), k])).entries()]

/** What one address shows before the page's scripts run: to search engines, and to apps that preview a link. */
export interface Seen extends Card { body: string; /** Facts in the form search engines ask for. */ data?: object; /** There is nothing here, so a search engine should forget it. */ gone?: boolean }
/** A cook who isn't listed gets the general text, so nothing leaks. */
export function seenAt(db: Db, address: string): Seen {
  const path = address.replace(/(.)\/$/, '$1'), id = /^\/cooks\/(\d{1,9})$/.exec(path)?.[1], k = id ? cookPage(db, Number(id)) : null
  const [, kind, name] = /^\/(cuisine|city)\/([a-z0-9-]{1,90})$/.exec(path) ?? []
  const gone = (): Seen => ({ ...HOME, body: about(HOME), gone: true })
  if (kind === 'cuisine') {
    const cuisine = CUISINES.find(x => slug(x) === name)
    if (!cuisine) return gone()
    const dishes = MENU.filter(d => d.cuisine === cuisine), cooks = findCooks(db, { cuisine })
    const c: Card = { title: `${cuisine} cooks who come to your home | ${APP_NAME}`, text: `Have ${dishes.slice(0, 3).map(d => d.name.toLowerCase()).join(', ')} and more cooked in your own kitchen. See the cooks, their prices and reviews.`, image: HOME.image, alt: HOME.alt }
    return { ...c, body: about(c, `<h2>Dishes</h2>${items(dishes.map(d => esc(d.name)))}${cooks.length ? `<h2>Cooks</h2>${items(cooks.map(cookLine))}` : ''}`) }
  }
  if (kind === 'city') {
    const cooks = findCooks(db, {}).filter(x => citySlug(x) === name), first = cooks[0]
    if (!first) return gone()
    const c: Card = { title: `Home cooks in ${first.city}, ${first.state} | ${APP_NAME}`, text: `Cooks in ${first.city} who come to your home and cook ${and([...new Set(cooks.flatMap(x => x.cuisines))].slice(0, 5))} food.`, image: HOME.image, alt: HOME.alt }
    return { ...c, body: about(c, items(cooks.map(cookLine))) }
  }
  if (id && !k) return gone()
  if (!k) {
    const c = { ...HOME, ...PAGES[path] }
    if (path !== '/' && path !== '/cooks') return { ...c, body: about(c) }
    const cooks = findCooks(db, {}), towns = cities(cooks)
    return { ...c, body: about(c, `${path === '/cooks' && cooks.length ? `<h2>Cooks</h2>${items(cooks.map(cookLine))}` : ''}<h2>Cuisines</h2>${items(CUISINES.map(x => link(`/cuisine/${slug(x)}`, x)))}${towns.length ? `<h2>Towns</h2>${items(towns.map(([s, x]) => link(`/city/${s}`, `${x.city}, ${x.state}`)))}` : ''}`),
      ...(path === '/' ? { data: { '@type': 'WebSite', name: APP_NAME } } : {}) }
  }
  const dish = k.sample.find(d => d.photo), photo = dish?.photo ?? k.face
  const stars = k.rating ? `${k.rating.stars.toFixed(1)} out of 5 stars from ${k.rating.count} review${k.rating.count === 1 ? '' : 's'}. ` : ''
  const c: Card = {
    title: `${k.name}, ${and(k.cuisines)} cook in ${k.city}, ${k.state} | ${APP_NAME}`,
    text: cut(`${stars}${k.bio}`.trim() || HOME.text, 200),
    image: photo ? `/api/photos/${photo}` : HOME.image, alt: dish?.name ?? (photo ? `Photo of ${k.name}` : HOME.alt),
  }
  return {
    ...c,
    body: `<h1>${esc(c.title.split(' | ')[0]!)}</h1><p>${esc(stars + k.bio)}</p><p>${dollars(k.rateCents)} an hour</p><h2>Menu</h2>${items(k.menu.map(d => esc(d.name)))}${k.reviews.length ? `<h2>Reviews</h2>${items(k.reviews.slice(0, 5).map(r => esc(`${r.by}, ${r.stars} out of 5. ${r.body}`)))}` : ''}
      <p>${k.cuisines.filter(x => CUISINES.includes(x)).map(x => link(`/cuisine/${slug(x)}`, `${x} cooks`)).join(', ')}, ${link(`/city/${citySlug(k)}`, `cooks in ${k.city}`)}</p>`,
    data: { '@type': 'Service', serviceType: 'Cook at your home', name: c.title.split(' | ')[0], description: k.bio, areaServed: `${k.city}, ${k.state}`, provider: { '@type': 'Person', name: k.name, jobTitle: 'Cook' },
      offers: { '@type': 'Offer', price: (k.rateCents / 100).toFixed(2), priceCurrency: 'USD', description: 'Price for an hour' },
      ...(k.rating ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: k.rating.stars, reviewCount: k.rating.count } } : {}) },
  }
}

/** Writes all of that into the page. The app replaces the text as soon as it starts. */
export function withText(html: string, c: Seen, base: string, path: string): string {
  const og = (k: string, v: string) => `<meta property="og:${k}" content="${esc(v)}"/>`
  const tags = [`<title>${esc(c.title)}</title>`, `<meta name="description" content="${esc(c.text)}"/>`, c.gone ? '<meta name="robots" content="noindex"/>' : `<link rel="canonical" href="${esc(base + path)}"/>`,
    og('type', 'website'), og('site_name', APP_NAME), og('title', c.title), og('description', c.text), og('url', base + path), og('image', base + c.image), og('image:alt', c.alt), '<meta name="twitter:card" content="summary_large_image"/>',
    // "<" can't stay as it is, or someone's text could end the script.
    c.data ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', url: base + path, ...c.data }).replace(/</g, '\\u003c')}</script>` : ''].join('')
  // Functions, because "$" in someone's text would mean something in a replacement string.
  return html.replace(/<title>.*?<\/title>/s, () => tags)
    .replace('<div id="root"></div>', () => `<div id="root"><main style="font-family:system-ui,sans-serif;line-height:1.5;padding:76px 18px;max-width:1084px;margin:0 auto;width:100%;box-sizing:border-box;overflow:auto">${c.body}<p>${[['/', APP_NAME], ...Object.entries(PAGES).map(([p, x]) => [p, x.title!.split(' | ')[0]!])].map(([p, t]) => link(p!, t!)).join(' ')}</p></main></div>`)
}

/** Every page a search engine should know. */
export function sitemap(db: Db, base: string): string {
  const cooks = findCooks(db, {}), paths = ['/', ...Object.keys(PAGES), ...CUISINES.map(x => `/cuisine/${slug(x)}`), ...cities(cooks).map(([s]) => `/city/${s}`), ...cooks.map(k => `/cooks/${k.id}`)]
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(p => `<url><loc>${esc(base + p)}</loc></url>`).join('')}</urlset>\n`
}
/** Search engines stay out of everything personal. Until the website has its own address, they stay out completely. */
export const robots = (base: string | undefined) => (base
  ? `User-agent: *\n${['/visits', '/account', '/admin', '/pay', '/payments', '/profile', '/hours', '/approval', '/consent', '/preview', '/questions', '/alerts', '/shopping', '/labels', '/earnings', '/reset', '/forgot', '/login', '/signup'].map(p => `Disallow: ${p}\n`).join('')}Sitemap: ${base}/sitemap.xml\n`
  : 'User-agent: *\nDisallow: /\n')
