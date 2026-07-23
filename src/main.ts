import './styles/fonts.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/hero.css'
import './styles/sections.css'

import logoFull from './assets/logo-traced.svg?raw'
import { SITE, DEMO_CONTENT, fullAddress } from './site.config'
import { HeroSequence } from './hero-sequence'
import { initSmoothScroll, initHero, initReveals, initChrome } from './scroll'
import { initLeadForm } from './lib/form'

/* Unlocks the JS-only styles (scroll reveals). Everything stays visible if
   this module never runs. */
document.documentElement.classList.add('js')

/* ── logo ─────────────────────────────────────────────────── */
document.querySelectorAll('[data-logo-full]').forEach((el) => {
  el.innerHTML = logoFull
  const svg = el.querySelector('svg')
  svg?.setAttribute('role', 'img')
  svg?.setAttribute('aria-label', 'A+ Roofer')
})

/* ── service-area chips + storm marquee ───────────────────── */
const areaList = document.querySelector('[data-area-list]')
if (areaList) {
  areaList.innerHTML = SITE.serviceArea.map((c) => `<li>${c}</li>`).join('')
}

const marquee = document.querySelector('[data-marquee]')
if (marquee) {
  const run = SITE.serviceArea.map((c) => `${c}`).join(' <i>·</i> ')
  // Duplicated so the -50% loop is seamless.
  marquee.innerHTML = `<span>${run} <i>·</i> </span><span>${run} <i>·</i> </span>`
}

/* ── flag any value still carrying a {{TOKEN}} ────────────────
   Keeps unverified claims visually obvious until they are filled in. */
document.querySelectorAll<HTMLElement>('[data-todo]').forEach((el) => {
  if (/\{\{[^}]+\}\}/.test(el.textContent ?? '')) el.classList.add('is-todo')
})

/* ── year ─────────────────────────────────────────────────── */
document.querySelectorAll('[data-year]').forEach((el) => {
  el.textContent = String(new Date().getFullYear())
})

/* ── local business schema ────────────────────────────────────
   Only verified facts go in. Placeholders are deliberately omitted
   rather than emitted as structured data. */
const ld = document.querySelector('[data-jsonld]')
if (ld) {
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'RoofingContractor',
    name: SITE.name,
    telephone: SITE.phone,
    url: location.origin,
    image: `${location.origin}/og.jpg`,
    address: {
      '@type': 'PostalAddress',
      streetAddress: SITE.address.street,
      addressLocality: SITE.address.city,
      addressRegion: SITE.address.state,
      postalCode: SITE.address.zip,
      addressCountry: SITE.address.country,
    },
    areaServed: SITE.serviceArea.map((c) => ({
      '@type': 'City',
      name: `${c}, ${SITE.address.state}`,
    })),
    description:
      'Storm damage, hail damage, insurance claim documentation, and full roof replacement across the Houston Gulf Coast.',
  }

  // Structured data is what search engines ingest and cache, so demo values
  // never go in it. No aggregateRating either — that would publish the
  // invented review score straight into search results.
  if (!DEMO_CONTENT) {
    schema.email = SITE.email
    schema.openingHours = SITE.hours
  }

  ld.textContent = JSON.stringify(schema)
}

/* ── favicon from the traced mark ─────────────────────────── */
import markSvg from './assets/mark-traced.svg?raw'
const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
if (favicon) {
  favicon.href =
    'data:image/svg+xml,' +
    encodeURIComponent(markSvg.replace('fill="currentColor"', 'fill="%23182440"'))
}

/* ── boot ─────────────────────────────────────────────────── */
initChrome()
initReveals()
initLeadForm()
initSmoothScroll()

const canvas = document.querySelector<HTMLCanvasElement>('[data-hero-canvas]')
if (canvas) {
  const seq = new HeroSequence(canvas)
  initHero(seq).catch((e) => console.error('hero init failed', e))
}

console.info(
  `%c${SITE.name}%c  ${SITE.phone}  ·  ${fullAddress()}`,
  'font-weight:700',
  'color:#5b6472',
)

if (DEMO_CONTENT) {
  console.warn(
    '%c⚠ DEMO CONTENT — NOT FOR PRODUCTION\n' +
      '%cThis page is showing invented credentials and testimonials for a real business.\n' +
      'Unverified: reviews, certifications, registration, insurance, hours, email, all stats.\n' +
      'Fabricated testimonials and certification claims carry real legal exposure.\n' +
      'Fix in src/site.config.ts, then set DEMO_CONTENT = false.',
    'font-weight:700;font-size:13px;color:#b45309',
    'color:#5b6472',
  )
}
