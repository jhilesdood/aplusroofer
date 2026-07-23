#!/usr/bin/env node
/** Drives the multi-step lead form: validation, navigation, submit, success. */

import { chromium } from 'playwright-core'

const URL = process.argv[2] ?? 'http://localhost:4173/'
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const results = []
const check = (name, pass, detail = '') => {
  results.push({ name, pass, detail })
  console.log(`  ${pass ? '✓' : '✗'} ${name}${detail ? `  — ${detail}` : ''}`)
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const consoleErrors = []
page.on('pageerror', (e) => consoleErrors.push(e.message))

await page.goto(URL, { waitUntil: 'networkidle' })
// Park the form mid-viewport, clear of the fixed header, the way a user sees it.
await page.evaluate(() => {
  const f = document.querySelector('[data-lead-form]')
  window.scrollTo({ top: window.scrollY + f.getBoundingClientRect().top - 140, behavior: 'instant' })
})
await page.waitForTimeout(700)

// 1 — blocked when nothing selected
await page.locator('[data-step="0"] [data-next]').click()
await page.waitForTimeout(200)
const err0 = await page.locator('[data-err="reason"]').textContent()
check('step 1 blocks empty submit', !!err0?.trim(), err0?.trim())
check(
  'step 1 still active after failed advance',
  await page.locator('[data-step="0"]').evaluate((e) => e.classList.contains('is-active')),
)

// 2 — advance with a choice
await page.locator('input[name="reason"][value="storm"]').check()
await page.locator('[data-step="0"] [data-next]').click()
await page.waitForTimeout(250)
check(
  'advances to step 2',
  await page.locator('[data-step="1"]').evaluate((e) => e.classList.contains('is-active')),
)

// 3 — validation on step 2
await page.locator('[data-step="1"] [data-next]').click()
await page.waitForTimeout(200)
check(
  'step 2 blocks empty address',
  !!(await page.locator('[data-err="address"]').textContent())?.trim(),
)

await page.fill('#f-addr', '1204 Fairmont Pkwy')
await page.fill('#f-city', 'Pasadena')
await page.locator('[data-step="1"] [data-next]').click()
await page.waitForTimeout(250)
check(
  'advances to step 3',
  await page.locator('[data-step="2"]').evaluate((e) => e.classList.contains('is-active')),
)

// 4 — back navigation preserves input
await page.locator('[data-step="2"] [data-back]').click()
await page.waitForTimeout(200)
// Assert the step is genuinely showing — inputValue() reads hidden fields too,
// so checking only the value would pass even if Back did nothing.
check(
  'back returns to step 2',
  (await page.locator('[data-step="1"]').evaluate((e) => e.classList.contains('is-active'))) &&
    (await page.locator('#f-addr').isVisible()) &&
    (await page.locator('#f-addr').inputValue()) === '1204 Fairmont Pkwy',
)
await page.locator('[data-step="1"] [data-next]').click()
await page.waitForTimeout(250)

// 5 — bad phone rejected
await page.fill('#f-name', 'Jordan Reyes')
await page.fill('#f-phone', '123')
await page.locator('[data-submit]').click()
await page.waitForTimeout(250)
check('rejects short phone', !!(await page.locator('[data-err="phone"]').textContent())?.trim())

// 6 — bad email rejected
await page.fill('#f-phone', '713-555-0142')
await page.fill('#f-email', 'nope@@bad')
await page.locator('[data-submit]').click()
await page.waitForTimeout(250)
check('rejects malformed email', !!(await page.locator('[data-err="email"]').textContent())?.trim())

// 7 — successful submit
await page.fill('#f-email', 'jordan@example.com')
await page.locator('[data-submit]').click()
await page.waitForTimeout(1800)
const doneVisible = await page.locator('[data-form-done]').isVisible()
const stepsHidden = !(await page.locator('[data-form-steps]').isVisible())
check('shows success state', doneVisible)
check('hides the step wizard on success', stepsHidden)

check('no page errors', consoleErrors.length === 0, consoleErrors.join(' | '))

await browser.close()

let failed = 0
for (const r of results) {
  if (!r.pass) failed++
  console.log(`  ${r.pass ? '✓' : '✗'} ${r.name}${r.detail ? `  — ${r.detail}` : ''}`)
}
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
