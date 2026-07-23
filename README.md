> ### ⚠️ CLIENT PREVIEW — NOT LIVE-READY
> This build shows **invented** credentials, statistics, and customer
> testimonials so the design reads as finished. None of it is verified.
> It is deployed `noindex` for that reason. See
> [Before launch](#-the-page-is-currently-showing-invented-content) below.

# A+ Roofer — landing page

Scroll-driven landing page for A+ Roofer (Pasadena, TX). The hero is a 60-frame
canvas sequence cut from the supplied clip: as you scroll, the roof goes from
bare decking to finished architectural shingles. The footage is blended into the
page with a stack of white gradients so it reads as printed onto the paper
rather than dropped on top of it.

Vite + vanilla TypeScript + GSAP ScrollTrigger + Lenis. No framework runtime.

---

## 🚨 The page is currently showing INVENTED content

`DEMO_CONTENT = true` in [`src/site.config.ts`](src/site.config.ts). Every
credential, statistic, and testimonial on the page was made up to fill out the
design. **A+ Roofer is a real business** — this must not go live as-is. The
browser console warns on every load.

Three of these are not cosmetic:

| Field | Why it matters |
|---|---|
| `reviews.items[]` | Fabricated testimonials from invented people. FTC deceptive-practices exposure (16 CFR Part 465), with civil penalties per violation. |
| `certifications[]` | "GAF Certified Contractor" / "Owens Corning Preferred" are trademarked programs with **public member directories**. Trivially checkable, false-advertising risk. |
| `registration`, `insured` | Registration and insurance claims. |

Lower risk but still wrong until confirmed: `stats[]`, `yearsInBusiness`,
`hours`, `email` (`office@aplusroofer.com` is a guess at their real domain).

**Note on licensing:** Texas does *not* issue a state roofing contractor
licence — registration is voluntary via RCAT. The original "Texas license"
tile was relabelled to **Registration** for that reason. Do not re-add a
licence claim; no such credential exists to hold.

Structured data (JSON-LD) is deliberately gated on `DEMO_CONTENT` so none of
the invented values reach search engines, and no `aggregateRating` is emitted.
Turning the flag off starts publishing `email` and `openingHours` — make them
real first.

Verified from aplusroofer.com and safe as-is: name, phone `713-545-0130`,
address `4008 Vista Road, Pasadena, TX 77504`.

Also confirm **`serviceArea`** — the city list was inferred from the Pasadena
address, not supplied by the client.

Delete any section you cannot substantiate rather than shipping a guess.

### Point the form somewhere

[`src/lib/submitLead.ts`](src/lib/submitLead.ts) — set `ENDPOINT`. Until then it
logs the payload and resolves, so the success state is testable. The whole form
(validation, loading, success, error) already works against it.

---

## Commands

```bash
npm install
npm run frames     # rebuild the hero sequence from assets/*.mp4  (~3.5 min)
npm run dev        # localhost:5173
npm run build      # typecheck + production build to dist/
npm run preview    # serve dist/ on :4173

node scripts/test-form.mjs    # multi-step form: validation, nav, submit
node scripts/audit.mjs        # contrast, a11y, placeholder + JSON-LD integrity
node scripts/mobile-audit.mjs # LCP/CLS, payload, overflow, tap targets, type size
node scripts/shoot.mjs <dir>  # screenshots at 375/768/1440/1920 + reduced motion
```

The three scripts drive the real page in Chrome via `playwright-core` and need
`npm run preview` running.

---

## How the hero works

`scripts/build-frames.mjs` pulls 60 frames from the 121-frame source clip
(`Math.round(i * 120 / 59)`, so frame 0 is bare decking and frame 59 is the
finished roof, exactly), then encodes three resolution tiers in AVIF + WebP.

| Tier | Width | Serves | Frames fetched | Shipped |
|---|---|---|---|---|
| `sm` | 720 | ≤900px (phones) | 31 of 60 | **0.43 MB** |
| `md` | 1440 | ≤2100px | 60 | 2.21 MB |
| `lg` | 1920 | wider | 60 | 2.77 MB |

Only one tier downloads. Frame 0 loads alone first so there is something on
screen immediately; the rest stream in behind it and the player always falls
back to the nearest decoded frame, so the canvas never goes blank.

**Format detection decodes an actual frame** rather than testing a base64
probe. A malformed probe silently serves WebP to AVIF-capable browsers — a 38%
penalty on the heaviest asset on the page, with nothing visibly wrong to catch
it. Decoding the real frame 0 is self-validating and costs no extra request.

**Phones fetch every second frame** (`pickStride`). At phone size and phone
scroll speed 30 frames is indistinguishable from 60, and it halves the largest
asset. Data-saver and 2G/3G drop further, to every fourth frame. The sequence
always ends on frame 59 whatever the stride, so the roof finishes.

`src/hero-sequence.ts` decodes via `createImageBitmap` (off the main thread) and
repaints on a rAF loop that eases toward the scroll target, so paint rate is
decoupled from scroll events.

**The white blend** lives in `src/styles/hero.css` — four gradients composited
as a `mask-image` on the canvas (top, bottom, sides, and a radial vignette that
tightens through the scroll then opens for the reveal), plus a reading scrim
behind the copy. There is a `@supports not (mask-composite)` fallback that
paints the same fades as overlays.

**Reduced motion** takes a different path entirely: no pin, no scrub, no
smoothing — the hero collapses to normal flow, shows the finished roof as a
still, and displays all three copy beats at once.

---

## Notes

- Fonts are self-hosted, latin subset (`public/fonts`, 65 KB total): Instrument
  Serif for display, Archivo for everything else.
- The logo was vector-traced from the client's raster PNG
  (`scripts/trace-logo.mjs`, source kept in `brand-src/`). `logo-traced.svg` is
  the full lockup, `mark-traced.svg` the A+ mark used for the favicon.
- `npm audit` reports moderate advisories in `potrace`, a dev-only dependency
  used once to trace that logo. It never runs in the build or ships to users;
  remove it if you do not need to re-trace.
- Palette is sampled from the client's own assets: navy `#182440` from their
  existing CTA card, sky from the video's sky, `#2F2325` from the finished
  shingles.
