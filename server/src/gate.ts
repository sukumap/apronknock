import { APP_NAME } from '@cook/shared'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

const MIN = 10, DAYS = 90, MOST_WRONG = 100
const same = (a: string, b: string) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest())
const page = (note: string, form = true) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${APP_NAME} test site</title></head>
<body style="font-family:system-ui,sans-serif;line-height:1.5;color:#14281b;background:#fff;max-width:420px;margin:0 auto;padding:64px 20px"><main><h1>${APP_NAME} test site</h1><p>${form ? 'This site is only for testing. Enter the access code to open it.' : 'This site is closed.'}</p>${note ? `<p role="alert" style="color:#b3261e">${note}</p>` : ''}
${form ? `<form method="post" action="/test-access"><label for="code">Access code</label><input id="code" name="code" type="password" required autocomplete="current-password" style="display:block;box-sizing:border-box;width:100%;font-size:18px;padding:12px;margin:6px 0 16px;border:1px solid #4c6153;border-radius:14px"><button style="font-size:18px;padding:12px 24px;border:0;border-radius:24px;color:#fff;background:#1d6a39">Open</button></form>` : ''}</main></body></html>`

/**
 * Keeps everybody without the access code out of a test site: pages, photos and the API.
 * A missing or short code closes the site, so a forgotten setting never opens it to strangers.
 */
export async function addGate(app: FastifyInstance, code: string) {
  const ready = code.length >= MIN, closed = `Set TEST_CODE to at least ${MIN} characters on the server.`
  // Changing the code makes every browser ask again. The cookie doesn't give the code away.
  const pass = createHmac('sha256', code).update('test-access').digest('base64url')
  const inside = (q: FastifyRequest) => ready && (q.headers.cookie ?? '').split(/;\s*/).some(c => c.startsWith('test_access=') && same(c.slice(12), pass))
  const wrong = { hour: 0, n: 0 }
  app.addHook('onRequest', async (q, r) => {
    const path = q.url.split('?')[0]
    if (path === '/api/health' || path === '/robots.txt' || (path === '/test-access' && q.method === 'POST') || inside(q)) return
    // 403 and not 401, because the app signs people out after a 401.
    if (q.url.startsWith('/api/')) return r.code(403).send({ error: 'This is a test site. Reload the page and enter the access code.' })
    return r.code(403).header('Cache-Control', 'no-store').type('text/html; charset=utf-8').send(page(ready ? '' : closed, ready))
  })
  // In its own corner, so no other address starts to accept forms.
  await app.register(async a => {
    a.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string' }, (_q, text, done) => done(null, Object.fromEntries(new URLSearchParams(text as string))))
    a.post('/test-access', { bodyLimit: 2000, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (q, r) => {
      const hour = Math.floor(Date.now() / 3_600_000), typed = (q.body as { code?: unknown } | null)?.code
      if (wrong.hour !== hour) Object.assign(wrong, { hour, n: 0 })
      const say = (note: string) => r.code(403).header('Cache-Control', 'no-store').type('text/html; charset=utf-8').send(page(note, ready))
      if (!ready) return say(closed)
      if (wrong.n >= MOST_WRONG) return say('Too many wrong codes. Try again in an hour.')
      if (typeof typed !== 'string' || !same(typed.trim(), code)) { wrong.n++; return say('That code isn’t right.') }
      return r.header('Set-Cookie', `test_access=${pass}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; SameSite=Lax${q.protocol === 'https' ? '; Secure' : ''}`).header('Cache-Control', 'no-store').redirect('/', 303)
    })
  })
}
