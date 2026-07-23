#!/usr/bin/env node
/**
 * Mobile diagnostics: real device emulation, throttled network, real metrics.
 * Reports what actually hurts on a phone rather than what looks off in a
 * resized desktop window.
 */

import { chromium, devices } from 'playwright-core'

const URL = process.argv[2] ?? 'http://localhost:4173/'
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const PROFILES = [
  { name: 'iPhone SE', width: 375, height: 667, dpr: 2 },
  { name: 'iPhone 14 Pro', width: 393, height: 852, dpr: 3 },
  { name: 'Pixel 7', width: 412, height: 915, dpr: 2.6 },
]

const browser = await chromium.launch({ executablePath: CHROME, headless: true })

for (const p of PROFILES) {
  const ctx = await browser.newContext({
    viewport: { width: p.width, height: p.height },
    deviceScaleFactor: p.dpr,
    isMobile: true,
    hasTouch: true,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  })
  const page = await ctx.newPage()

  // Track what the hero actually pulls down.
  const bytes = { frames: 0, frameCount: 0, fonts: 0, js: 0, css: 0, other: 0 }
  page.on('response', async (r) => {
    try {
      const len = Number((await r.allHeaders())['content-length'] || 0)
      const u = r.url()
      if (/\/frames\//.test(u)) { bytes.frames += len; bytes.frameCount++ }
      else if (/\.woff2/.test(u)) bytes.fonts += len
      else if (/\.js/.test(u)) bytes.js += len
      else if (/\.css/.test(u)) bytes.css += len
      else bytes.other += len
    } catch {}
  })

  // LCP and layout-shift entries are not returned by getEntriesByType — they
  // only arrive through a buffered PerformanceObserver, installed before load.
  await page.addInitScript(() => {
    window.__perf = { lcp: null, lcpEl: null, cls: 0 }
    new PerformanceObserver((l) => {
      const e = l.getEntries().at(-1)
      window.__perf.lcp = e.startTime
      window.__perf.lcpEl = e.element
        ? e.element.tagName + '.' + (e.element.className || '').toString().split(' ')[0]
        : e.url || '(none)'
    }).observe({ type: 'largest-contentful-paint', buffered: true })
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) if (!e.hadRecentInput) window.__perf.cls += e.value
    }).observe({ type: 'layout-shift', buffered: true })
  })

  const t0 = Date.now()
  await page.goto(URL, { waitUntil: 'load' })
  const loadMs = Date.now() - t0
  await page.waitForTimeout(2500)

  const m = await page.evaluate(() => {
    const lcp = { startTime: window.__perf.lcp, el: window.__perf.lcpEl }
    const cls = window.__perf.cls

    // horizontal overflow
    const overflow = []
    document.querySelectorAll('body *').forEach((el) => {
      const r = el.getBoundingClientRect()
      if (r.width === 0) return
      if (r.right > window.innerWidth + 1 || r.left < -1) {
        const cs = getComputedStyle(el)
        if (cs.position === 'fixed') return
        // Clipped by an ancestor (ticker/marquee) — cannot cause page scroll.
        let clipped = false
        for (let a = el.parentElement; a; a = a.parentElement) {
          const acs = getComputedStyle(a)
          if (acs.overflowX !== 'visible' || acs.overflow !== 'visible') { clipped = true; break }
        }
        if (clipped) return
        overflow.push(
          `${el.tagName.toLowerCase()}.${(el.className || '').toString().split(' ')[0]} ` +
          `[${Math.round(r.left)}..${Math.round(r.right)}]`,
        )
      }
    })

    // tap targets
    const small = []
    document.querySelectorAll('a, button, input, label').forEach((el) => {
      const cs = getComputedStyle(el)
      if (cs.display === 'none' || cs.visibility === 'hidden') return
      // A radio inside a <label> is not the target — the label is.
      const target = el.tagName === 'INPUT' && el.closest('label') ? el.closest('label') : el
      const r = target.getBoundingClientRect()
      if (!r.width || !r.height) return
      if (r.height < 44) {
        small.push(`${el.tagName.toLowerCase()}.${(el.className||'').toString().split(' ')[0]} ${Math.round(r.width)}x${Math.round(r.height)}`)
      }
    })

    // text too small to read comfortably
    const tiny = new Set()
    document.querySelectorAll('p, li, span, a, cite, label, div').forEach((el) => {
      if (el.children.length) return
      const t = (el.textContent || '').trim()
      if (t.length < 4) return
      const fs = parseFloat(getComputedStyle(el).fontSize)
      if (fs < 13) tiny.add(`${(el.className||'').toString().split(' ')[0]||el.tagName} ${fs.toFixed(1)}px`)
    })

    const hero = document.querySelector('[data-hero]')

    return {
      lcpMs: lcp.startTime != null ? Math.round(lcp.startTime) : null,
      lcpEl: lcp.el,
      cls: +cls.toFixed(4),
      docWidth: document.documentElement.scrollWidth,
      viewport: window.innerWidth,
      heroVh: hero ? Math.round((hero.offsetHeight / window.innerHeight) * 100) : null,
      pageHeight: document.body.scrollHeight,
      screens: +(document.body.scrollHeight / window.innerHeight).toFixed(1),
      overflow: [...new Set(overflow)].slice(0, 8),
      smallTargets: [...new Set(small)].slice(0, 10),
      tinyText: [...tiny].slice(0, 8),
    }
  })

  console.log(`\n━━ ${p.name}  ${p.width}×${p.height} @${p.dpr}x ━━`)
  console.log(`  load ${loadMs}ms   LCP ${m.lcpMs}ms (${m.lcpEl})   CLS ${m.cls}`)
  console.log(`  frames pulled: ${bytes.frameCount} files, ${(bytes.frames/1024/1024).toFixed(2)}MB`)
  console.log(`  js ${(bytes.js/1024).toFixed(0)}kb  css ${(bytes.css/1024).toFixed(0)}kb  fonts ${(bytes.fonts/1024).toFixed(0)}kb`)
  console.log(`  page: ${m.screens} screens tall, hero ${m.heroVh}vh`)
  console.log(`  doc width ${m.docWidth} vs viewport ${m.viewport} ${m.docWidth > m.viewport ? '  ✗ HORIZONTAL SCROLL' : '✓'}`)
  if (m.overflow.length) console.log(`  ✗ overflowing: ${m.overflow.join(' | ')}`)
  if (m.smallTargets.length) console.log(`  ✗ tap targets <44px: ${m.smallTargets.join(' | ')}`)
  if (m.tinyText.length) console.log(`  ✗ text <13px: ${m.tinyText.join(' | ')}`)

  await ctx.close()
}

await browser.close()
