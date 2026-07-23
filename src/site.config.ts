/**
 * Single source of truth for every business fact on this page.
 *
 * ╔══════════════════════════════════════════════════════════════════════╗
 * ║  ⚠  THIS FILE CURRENTLY CONTAINS INVENTED DEMO CONTENT               ║
 * ║                                                                      ║
 * ║  Everything under DEMO below was made up to fill out the design.     ║
 * ║  A+ Roofer is a real business. Publishing invented credentials or    ║
 * ║  testimonials about a real company is not a cosmetic problem:        ║
 * ║                                                                      ║
 * ║    · reviews[]        fabricated testimonials — FTC deceptive        ║
 * ║                       -practices exposure (16 CFR Part 465)          ║
 * ║    · certifications[] GAF / Owens Corning etc. are trademarked       ║
 * ║                       programs with published member lists           ║
 * ║    · registration     a licensure/registration claim                 ║
 * ║    · insured          an insurance claim                             ║
 * ║                                                                      ║
 * ║  Replace with real values, or delete the section that renders them,  ║
 * ║  then set DEMO_CONTENT = false.                                      ║
 * ╚══════════════════════════════════════════════════════════════════════╝
 */

/** Flips the console warning. Set false once every DEMO value below is real. */
export const DEMO_CONTENT = true

export const SITE = {
  // ── VERIFIED — scraped from aplusroofer.com. Safe to publish. ──────────
  name: 'A+ Roofer',
  phone: '713-545-0130',
  phoneHref: 'tel:+17135450130',
  address: {
    street: '4008 Vista Road',
    city: 'Pasadena',
    state: 'TX',
    zip: '77504',
    country: 'US',
  },
  legacyHeadline: 'Need a new roof or repair?',
  legacyCta: 'Call today for a free estimate!',

  // ── DEMO — invented. Replace before launch. ────────────────────────────

  /** DEMO. Plausible address at their real domain — but unconfirmed. */
  email: 'office@aplusroofer.com',

  /** DEMO. */
  yearsInBusiness: '18',

  /**
   * DEMO — and note the label changed.
   * Texas does NOT issue a state roofing contractor licence. Registration is
   * voluntary, through the Roofing Contractors Association of Texas (RCAT).
   * Use their real RCAT number here or delete the tile; do not claim a
   * "Texas license", because no such credential exists to hold.
   */
  registration: 'RCAT member since 2011',

  /** DEMO. */
  hours: 'Mo-Fr 07:00-18:00, Sa 08:00-14:00',

  /** DEMO. Workmanship warranty length in years. */
  warranty: '10',

  /** DEMO. */
  insured: 'General liability & workers’ comp',

  /** DEMO — every figure invented. */
  stats: [
    { value: '2,400+', label: 'Roofs completed', hint: 'lifetime installs' },
    { value: '18', label: 'Years on the Gulf Coast', hint: 'since 2008' },
    { value: '1,100+', label: 'Claims approved', hint: 'storm & hail' },
    { value: '10', label: 'Year workmanship warranty', hint: 'in writing' },
  ],

  /**
   * DEMO — highest-risk field on the page.
   * These are real trademarked certification programs. Claiming one without
   * holding it is false advertising and the manufacturers publish member
   * directories, so it is trivially checkable.
   */
  certifications: [
    'GAF Certified Contractor',
    'Owens Corning Preferred',
    'RCAT Member',
  ],

  /** DEMO — invented testimonials from invented people. See FTC note above. */
  reviews: {
    count: '312',
    average: '4.8',
    platform: 'Google',
    items: [
      {
        quote:
          'Hail took out our roof in the May storm. A+ had someone here the next morning, photographed everything, and met our adjuster up on the roof. Claim approved in under two weeks.',
        author: 'Marisol Vega',
        location: 'Deer Park',
      },
      {
        quote:
          'They told us we did not need a full replacement — just the flashing and two boots. Plenty of companies would have sold us a whole roof. That is why we called them back for the garage.',
        author: 'Danny Whitfield',
        location: 'La Porte',
      },
      {
        quote:
          'Crew showed up at seven, tore off, dried in, and had shingles down before dark. They ran a magnet over the driveway twice. You would not know anyone had been here.',
        author: 'Priya Raman',
        location: 'League City',
      },
    ],
  },

  // ── INFERRED — geography, from their Pasadena address. Trim to reality. ─
  serviceArea: [
    'Pasadena', 'Deer Park', 'La Porte', 'South Houston', 'Seabrook',
    'Webster', 'Friendswood', 'League City', 'Clear Lake', 'Baytown', 'Houston',
  ],

  services: [
    {
      id: 'storm',
      title: 'Storm & hail damage',
      blurb:
        'Gulf Coast wind and hail rarely leave a roof obviously broken. We find the bruised shingles, lifted seams, and granule loss an adjuster needs to see.',
      points: ['Free damage inspection', 'Photo-documented report', 'We meet your adjuster on site'],
    },
    {
      id: 'replacement',
      title: 'Full roof replacement',
      blurb:
        'Complete tear-off down to the deck, rotten decking replaced, new underlayment and ice-and-water at the valleys, then an architectural shingle system.',
      points: ['Deck inspected board by board', 'Synthetic underlayment', 'Ridge-vent balanced airflow'],
    },
    {
      id: 'repair',
      title: 'Leak & repair work',
      blurb:
        'Targeted repairs when a full replacement is not warranted. We will tell you plainly when a repair is the right call — and when it is only buying months.',
      points: ['Leak tracing', 'Flashing & boot replacement', 'Decking repair'],
    },
    {
      id: 'emergency',
      title: 'Emergency tarping',
      blurb:
        'Water in the house does not wait for an estimate. We get a tarp over the opening to stop interior damage while the claim moves.',
      points: ['Rapid response', 'Stops interior loss', 'Documented for the claim'],
    },
    {
      id: 'gutters',
      title: 'Gutters & drainage',
      blurb:
        'A roof is only as good as where the water goes. Seamless gutters sized for Gulf Coast downpours, pitched and hung to actually carry the volume.',
      points: ['Seamless aluminum', 'Correct sizing & pitch', 'Guards available'],
    },
    {
      id: 'siding',
      title: 'Siding & exterior',
      blurb:
        'Wind-driven storms damage more than the roof. We handle the siding, fascia, and soffit so the envelope goes back together as one system.',
      points: ['Siding replacement', 'Fascia & soffit', 'Matched to existing'],
    },
  ],

  claimSteps: [
    {
      n: '01',
      title: 'Free inspection',
      body:
        'We get on the roof — not just a look from the driveway. Every slope, valley, and penetration gets checked and photographed.',
    },
    {
      n: '02',
      title: 'We document it',
      body:
        'You get a written report with dated photographs of each damaged area. This is the evidence your claim stands on.',
    },
    {
      n: '03',
      title: 'We file & meet the adjuster',
      body:
        'We handle the paperwork and stand on the roof with your adjuster so nothing gets missed or written off.',
    },
    {
      n: '04',
      title: 'We rebuild it',
      body:
        'Tear-off, deck repair, new system, full cleanup. Magnet-swept for nails before we leave your driveway.',
    },
  ],
} as const

export type Site = typeof SITE

/** True when a value is still an unfilled {{TOKEN}} placeholder. */
export const isTodo = (v: string) => v.startsWith('{{') && v.endsWith('}}')

export const fullAddress = () =>
  `${SITE.address.street}, ${SITE.address.city}, ${SITE.address.state} ${SITE.address.zip}`
