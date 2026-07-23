import { defineConfig, type Plugin } from 'vite'
import { SITE } from './src/site.config'

/**
 * Substitutes %%TOKEN%% in index.html from site.config.ts, so the markup stays
 * static (good for SEO and LCP) without duplicating the business facts.
 *
 * Unverified values are stored in the config as {{TOKEN}}, so they survive this
 * pass and render as an obvious placeholder rather than a plausible claim.
 */
function htmlVars(): Plugin {
  const vars: Record<string, string> = {
    PHONE: SITE.phone,
    PHONE_HREF: SITE.phoneHref,
    STREET: SITE.address.street,
    CITY: SITE.address.city,
    STATE: SITE.address.state,
    ZIP: SITE.address.zip,
    LEGACY_HEADLINE: SITE.legacyHeadline,
    LEGACY_CTA: SITE.legacyCta,

    REGISTRATION: SITE.registration,
    INSURED: SITE.insured,
    WARRANTY: SITE.warranty,
    HOURS: SITE.hours,
    EMAIL: SITE.email,
    CERT: SITE.certifications[0],
    CERT_2: SITE.certifications[1],
    YEARS: SITE.yearsInBusiness,

    STAT_1: SITE.stats[0].value,
    STAT_2: SITE.stats[1].value,
    STAT_3: SITE.stats[2].value,
    STAT_4: SITE.stats[3].value,

    REVIEW_AVG: SITE.reviews.average,
    REVIEW_COUNT: SITE.reviews.count,
    REVIEW_PLATFORM: SITE.reviews.platform,
    REVIEW_1: SITE.reviews.items[0].quote,
    REVIEW_1_NAME: SITE.reviews.items[0].author,
    REVIEW_1_CITY: SITE.reviews.items[0].location,
    REVIEW_2: SITE.reviews.items[1].quote,
    REVIEW_2_NAME: SITE.reviews.items[1].author,
    REVIEW_2_CITY: SITE.reviews.items[1].location,
    REVIEW_3: SITE.reviews.items[2].quote,
    REVIEW_3_NAME: SITE.reviews.items[2].author,
    REVIEW_3_CITY: SITE.reviews.items[2].location,
  }

  // Values land in text nodes, so bare &, < and > have to be escaped or the
  // markup is invalid (e.g. "General liability & workers' comp").
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

  return {
    name: 'a-plus-html-vars',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) =>
        html.replace(/%%([A-Z0-9_]+)%%/g, (whole, key: string) =>
          key in vars ? esc(vars[key]) : whole,
        ),
    },
  }
}

export default defineConfig({
  plugins: [htmlVars()],
  build: {
    target: 'es2020',
    cssCodeSplit: false,
    assetsInlineLimit: 2048,
  },
  server: { port: 5173, open: false },
})
