import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import type { BrowserContext, Page } from '@playwright/test'

/** Checks every kind of page against the WCAG 2.2 AA rules that a program can check, in both color schemes. */
const PASSWORD = 'try-the-app-2027'
const PAGES: Record<string, string[]> = {
  guest: ['/', '/cooks', '/cuisine/mexican', '/city/troy-mi', '/ideas', '/how-it-works', '/benefits', '/faq', '/cook-with-us', '/contact', '/privacy', '/terms', '/credits', '/waitlist', '/login', '/signup', '/forgot', '/reset?token=x'],
  sam: ['/cooks', '/visits', '/account', '/payments', '/invite'],
  rosa: ['/alerts', '/visits', '/hours', '/profile', '/approval', '/account', '/preview', '/payments', '/earnings'],
  noor: ['/approval', '/consent'],
  priya: ['/visits'],
  team: ['/admin'],
}
/** Sign-ins are limited to ten a minute, so each person signs in once. */
const signedIn: Record<string, Awaited<ReturnType<BrowserContext['storageState']>>> = {}
async function signIn(p: Page, who: string) {
  if (who === 'guest' || signedIn[who]) return
  await p.goto('/login')
  await p.getByLabel('Email').fill(`${who}@example.com`)
  await p.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await p.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(p).not.toHaveURL(/login/)
  signedIn[who] = await p.context().storageState()
}
async function check(p: Page, name: string, found: string[]) {
  await expect(p.getByLabel('Loading')).toHaveCount(0)
  await expect(p.getByRole('heading', { level: 1 }).filter({ visible: true }).first()).toBeVisible()
  const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  for (const v of r.violations) found.push(`${name}: ${v.id} (${v.nodes.length}) ${v.nodes[0]!.html.slice(0, 200)} ${v.nodes[0]!.failureSummary?.split('\n')[1]?.trim() ?? ''}`)
  if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) found.push(`${name}: wider than the screen`)
}
for (const [look, colorScheme, width] of [['wide and light', 'light', 1280], ['narrow and dark', 'dark', 320]] as const) {
  test(`accessibility rules, ${look}`, async ({ browser }) => {
    test.setTimeout(240_000)
    const found: string[] = []
    for (const [who, paths] of Object.entries(PAGES)) {
      const c = await browser.newContext({ colorScheme, viewport: { width, height: 800 }, storageState: signedIn[who] }), p = await c.newPage()
      await signIn(p, who)
      for (const path of paths) { await p.goto(path); await check(p, `${who} ${path}`, found) }
      if (who === 'guest' || who === 'sam') {
        await p.goto('/cooks')
        await p.getByRole('button', { name: /^See .* menu$/ }).first().click()
        await expect(p.getByRole('heading', { name: 'Which times suit you?' })).toBeVisible()
        await check(p, `${who} cook`, found)
      }
      if (who === 'priya') { await p.getByText('Elena R.').first().click(); await expect(p.getByText('Messages', { exact: true }).first()).toBeVisible(); await check(p, 'priya visit', found) }
      await c.close()
    }
    expect(found).toEqual([])
  })
}
