#!/usr/bin/env node
/**
 * Vector-traces the client's raster logo into a clean SVG path.
 *
 * The source is a 799x553 white-on-transparent PNG with a brushed-metal
 * texture. Only the alpha channel carries the shape, so we lift alpha into a
 * flat black/white mask, upscale to smooth the ragged brushed edges, then
 * potrace it. Output is a single path using currentColor.
 */

import { promisify } from 'node:util'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import potrace from 'potrace'

const trace = promisify(potrace.trace)
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const SRC = process.argv[2] ?? path.join(ROOT, 'brand-src', 'logo-original.png')
const SCALE = 3

async function main() {
  const img = sharp(SRC).ensureAlpha()
  const meta = await img.metadata()

  // Alpha -> flat mask. Blur+threshold knocks the brushed edge noise off so
  // potrace does not emit a thousand micro-curves.
  const mask = await sharp(SRC)
    .ensureAlpha()
    .extractChannel('alpha')
    .resize({ width: meta.width * SCALE, kernel: 'lanczos3' })
    .blur(2.2)
    .threshold(128)
    .negate() // potrace traces black on white
    .png()
    .toBuffer()

  const svg = await trace(mask, {
    threshold: 128,
    turdSize: 40, // drop specks left by the texture
    alphaMax: 1.0, // allow corners — this mark is geometric
    optCurve: true,
    optTolerance: 0.35,
    turnPolicy: potrace.Potrace.TURNPOLICY_MINORITY,
  })

  // Pull the path data out and re-emit with a tight, normalised viewBox.
  const d = [...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]).join(' ')
  if (!d) throw new Error('potrace returned no path data')

  const w = meta.width * SCALE
  const h = meta.height * SCALE

  // Tight bbox of the ink, in source pixels, so the SVG has no dead margin.
  const { data, info } = await sharp(SRC)
    .ensureAlpha()
    .extractChannel('alpha')
    .raw()
    .toBuffer({ resolveWithObject: true })
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data[y * info.width + x] > 100) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
    }
  }
  const vb = [x0 * SCALE, y0 * SCALE, (x1 - x0 + 1) * SCALE, (y1 - y0 + 1) * SCALE]

  const out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" fill="currentColor"><path fill-rule="evenodd" d="${d}"/></svg>`

  await writeFile(path.join(ROOT, 'src', 'assets', 'logo-traced.svg'), out)

  console.log(`  source   ${meta.width}x${meta.height}  traced at ${w}x${h}`)
  console.log(`  viewBox  ${vb.join(' ')}`)
  console.log(`  path     ${(d.length / 1024).toFixed(1)}kb`)
  console.log(`  -> src/assets/logo-traced.svg`)
}

main().catch((e) => {
  console.error('trace failed:', e.message)
  process.exit(1)
})
