#!/usr/bin/env node
/**
 * Accessibility + integrity audit. No external a11y lib — these are the checks
 * that actually matter for this page, run against the live DOM.
 */

import { chromium } from 'playwright-core'

const URL = process.argv[2] ?? 'http://localhost:4173/'
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const browser = await chromium.launch({ executablePath: CHROME, headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto(URL, { waitUntil: 'networkidle' })
await page.waitForTimeout(1200)

const report = await page.evaluate(() => {
  const out = { pass: [], fail: [], info: {} }
  const ok = (n, c, d = '') => (c ? out.pass : out.fail).push(d ? `${n} — ${d}` : n)

  // ── contrast ──
  const lum = (rgb) => {
    const [r, g, b] = rgb.map((v) => {
      const s = v / 255
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const parse = (s) => (s.match(/\d+(\.\d+)?/g) || []).slice(0, 3).map(Number)
  const bgOf = (el) => {
    let n = el
    while (n && n !== document.documentElement) {
      const c = getComputedStyle(n).backgroundColor
      const p = parse(c)
      if (p.length === 3 && !/rgba\([^)]*,\s*0\)/.test(c)) return p
      n = n.parentElement
    }
    return [255, 255, 255]
  }
  const ratio = (a, b) => {
    const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x)
    return (l1 + 0.05) / (l2 + 0.05)
  }

  const bad = []
  document
    .querySelectorAll('p, li, a, h1, h2, h3, span, label, cite, blockquote, legend, button, address')
    .forEach((el) => {
      const t = (el.textContent || '').trim()
      if (!t || el.children.length > 0) return
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height) return
      const fg = parse(cs.color)
      const bg = bgOf(el)
      if (fg.length < 3) return
      const size = parseFloat(cs.fontSize)
      const bold = +cs.fontWeight >= 700
      const large = size >= 24 || (size >= 18.66 && bold)
      const need = large ? 3 : 4.5
      const cr = ratio(fg, bg)
      if (cr < need) {
        bad.push(`${el.tagName.toLowerCase()}.${(el.className || '').toString().split(' ')[0]} ${cr.toFixed(2)}:1 (needs ${need}) "${t.slice(0, 34)}"`)
      }
    })
  ok('text contrast meets WCAG AA', bad.length === 0, bad.slice(0, 8).join(' | '))
  out.info.contrastChecked = document.querySelectorAll('p,li,a,h1,h2,h3,span,label').length

  // ── structure ──
  const h1 = document.querySelectorAll('h1')
  ok('exactly one h1', h1.length === 1, `found ${h1.length}`)

  const levels = [...document.querySelectorAll('h1,h2,h3,h4')].map((h) => +h.tagName[1])
  let skip = null
  for (let i = 1; i < levels.length; i++) if (levels[i] - levels[i - 1] > 1) skip = `${levels[i - 1]}->${levels[i]}`
  ok('no heading level skipped', !skip, skip ?? '')

  // ── images / canvas ──
  const noAlt = [...document.querySelectorAll('img')].filter((i) => !i.hasAttribute('alt'))
  ok('all img have alt', noAlt.length === 0, noAlt.map((i) => i.src).join(', '))

  const cv = document.querySelector('canvas')
  ok('hero canvas has accessible name', !!cv?.getAttribute('aria-label'))

  // ── forms ──
  const unlabeled = [...document.querySelectorAll('input')].filter((i) => {
    if (i.type === 'radio') return !i.closest('label')
    return !document.querySelector(`label[for="${i.id}"]`) && !i.closest('label')
  })
  ok('every input is labelled', unlabeled.length === 0, unlabeled.map((i) => i.name).join(', '))

  const smallFont = [...document.querySelectorAll('input')].filter(
    (i) => parseFloat(getComputedStyle(i).fontSize) < 16,
  )
  ok('inputs >=16px (no iOS zoom)', smallFont.length === 0, smallFont.map((i) => i.name).join(', '))

  // ── touch targets ──
  const small = []
  document.querySelectorAll('a, button').forEach((el) => {
    const cs = getComputedStyle(el)
    if (cs.display === 'none' || cs.visibility === 'hidden') return
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height) return
    if (el.closest('.hdr__nav') || el.closest('.ftr') || el.closest('.storm__track')) return
    if (r.height < 44 && r.width < 44) small.push(`${el.tagName}.${(el.className||'').toString().split(' ')[0]} ${Math.round(r.width)}x${Math.round(r.height)}`)
  })
  ok('primary targets >=44px', small.length === 0, small.slice(0, 6).join(' | '))

  // ── links ──
  const emptyLinks = [...document.querySelectorAll('a')].filter(
    (a) => !(a.textContent || '').trim() && !a.getAttribute('aria-label'),
  )
  ok('no unnamed links', emptyLinks.length === 0, emptyLinks.map((a) => a.getAttribute('href')).join(', '))

  ok('skip link present', !!document.querySelector('.skip'))
  ok('lang set', !!document.documentElement.lang)

  // ── integrity: nothing unverified pretending to be real ──
  const tokenNodes = [...document.querySelectorAll('*')].filter(
    (el) => el.children.length === 0 && /\{\{[^}]+\}\}/.test(el.textContent || ''),
  )
  const unflagged = tokenNodes.filter((el) => !el.closest('[data-todo]'))
  ok('every {{TOKEN}} is flagged as a placeholder', unflagged.length === 0,
     unflagged.map((e) => e.textContent.trim().slice(0, 24)).join(' | '))
  out.info.placeholders = tokenNodes.length

  // structured data must contain no placeholders
  const ldEl = document.querySelector('script[type="application/ld+json"]')
  let ldOk = false, ldClean = false
  try {
    const j = JSON.parse(ldEl.textContent)
    ldOk = j['@type'] === 'RoofingContractor' && !!j.telephone && !!j.address
    ldClean = !/\{\{/.test(ldEl.textContent)
  } catch {}
  ok('JSON-LD valid RoofingContractor', ldOk)
  ok('JSON-LD free of placeholders', ldClean)

  out.info.phoneLinks = document.querySelectorAll('a[href^="tel:"]').length
  return out
})

// keyboard: can we tab to the primary CTA and is focus visible?
await page.keyboard.press('Tab')
const firstFocus = await page.evaluate(() => {
  const el = document.activeElement
  const cs = getComputedStyle(el)
  return { tag: el.tagName, cls: (el.className || '').toString(), outline: cs.outlineWidth }
})

await browser.close()

console.log('\n── PASS ──')
for (const p of report.pass) console.log('  ✓ ' + p)
if (report.fail.length) {
  console.log('\n── FAIL ──')
  for (const f of report.fail) console.log('  ✗ ' + f)
}
console.log('\n── INFO ──')
console.log('  first tab stop:', firstFocus.tag, firstFocus.cls || '(skip link)')
for (const [k, v] of Object.entries(report.info)) console.log(`  ${k}: ${v}`)
console.log(`\n${report.pass.length} passed, ${report.fail.length} failed`)
process.exit(report.fail.length ? 1 : 0)
