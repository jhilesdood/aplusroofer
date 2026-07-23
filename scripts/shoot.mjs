#!/usr/bin/env node
/**
 * Verification harness. Drives the real page in the system Chrome and captures:
 *   · the hero at several scroll depths (so the frame scrub + white blend is visible)
 *   · full-page renders at each breakpoint
 *   · a reduced-motion pass
 *   · console errors
 *
 * Usage: node scripts/shoot.mjs [outDir] [url]
 */

import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'

const OUT = process.argv[2] ?? '/tmp/shots'
const URL = process.argv[3] ?? 'http://localhost:4173/'
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const VIEWPORTS = [
  { name: '375', width: 375, height: 812 },
  { name: '768', width: 768, height: 1024 },
  { name: '1440', width: 1440, height: 900 },
  { name: '1920', width: 1920, height: 1080 },
]

const errors = []

async function settle(page, ms = 900) {
  await page.waitForTimeout(ms)
}

/** Scrolls to an absolute fraction of the hero's scrollable range. */
async function scrollHero(page, frac) {
  await page.evaluate((f) => {
    const hero = document.querySelector('[data-hero]')
    if (!hero) return window.scrollTo(0, 0)
    const top = hero.offsetTop
    const range = hero.offsetHeight - window.innerHeight
    window.scrollTo({ top: top + range * f, behavior: 'instant' })
  }, frac)
  await settle(page, 700)
}

async function main() {
  await mkdir(OUT, { recursive: true })

  const browser = await chromium.launch({ executablePath: CHROME, headless: true })

  for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 1,
    })
    const page = await ctx.newPage()
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`[${vp.name}] ${m.text()}`)
    })
    page.on('pageerror', (e) => errors.push(`[${vp.name}] PAGEERROR ${e.message}`))

    await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 })
    await settle(page, 1600) // let frame 0 decode

    // hero scrub states
    for (const f of [0, 0.35, 0.75, 1]) {
      await scrollHero(page, f)
      await page.screenshot({ path: `${OUT}/hero-${vp.name}-p${String(f).replace('.', '')}.png` })
    }

    // Walk the whole page so IntersectionObserver reveals actually fire,
    // otherwise the full-page capture shows every section still hidden.
    await page.evaluate(async () => {
      const step = window.innerHeight * 0.6
      for (let y = 0; y < document.body.scrollHeight; y += step) {
        window.scrollTo({ top: y, behavior: 'instant' })
        await new Promise((r) => setTimeout(r, 90))
      }
    })
    await settle(page, 900)

    // full page
    await page.evaluate(() => window.scrollTo(0, 0))
    await settle(page, 700)
    await page.screenshot({ path: `${OUT}/full-${vp.name}.png`, fullPage: true })

    await ctx.close()
  }

  // reduced motion
  const rmCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  })
  const rm = await rmCtx.newPage()
  rm.on('pageerror', (e) => errors.push(`[reduced-motion] PAGEERROR ${e.message}`))
  await rm.goto(URL, { waitUntil: 'networkidle', timeout: 60000 })
  await settle(rm, 2000)
  await rm.screenshot({ path: `${OUT}/reduced-motion.png`, fullPage: false })

  // does the hero actually unpin?
  const heroH = await rm.evaluate(() => {
    const h = document.querySelector('[data-hero]')
    return h ? { height: h.offsetHeight, vh: window.innerHeight } : null
  })
  await rmCtx.close()

  await browser.close()

  console.log(`\nshots -> ${OUT}`)
  console.log(
    `reduced-motion hero height ${heroH?.height}px vs viewport ${heroH?.vh}px ` +
      `(${heroH && heroH.height < heroH.vh * 1.6 ? '✓ unpinned' : '✗ still pinned'})`,
  )
  if (errors.length) {
    console.log(`\n✗ ${errors.length} console error(s):`)
    for (const e of [...new Set(errors)].slice(0, 20)) console.log('   ' + e)
  } else {
    console.log('✓ no console errors')
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
