#!/usr/bin/env node
/**
 * Turns the source roof-transformation clip into the hero scroll sequence.
 *
 *   source: 3840x2160, 24fps, 121 frames (0..120)
 *   output: 60 frames per tier, AVIF + WebP
 *
 * Frame 0 is bare decking, frame 120 is the finished roof. The index map below
 * hits both endpoints exactly so the sequence starts and ends on the real beats.
 *
 * Usage:  node scripts/build-frames.mjs [--force]
 */

import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdir, rm, readdir, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const run = promisify(execFile)
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const SOURCE = path.join(
  ROOT,
  'assets',
  'hf_20260723_200756_a5348f1e-6e92-47d6-a58a-447527caecca.mp4',
)

const FRAME_COUNT = 60
const SOURCE_LAST = 120

/** i in 0..59  ->  source frame 0..120, endpoints exact. */
const sourceIndex = (i) => Math.round((i * SOURCE_LAST) / (FRAME_COUNT - 1))

const TIERS = [
  { name: 'sm', width: 720, avifQuality: 46, webpQuality: 68 },
  { name: 'md', width: 1440, avifQuality: 44, webpQuality: 66 },
  { name: 'lg', width: 1920, avifQuality: 42, webpQuality: 64 },
]

const OUT = path.join(ROOT, 'public', 'frames')
const TMP = path.join(ROOT, '.frame-cache')

const pad = (n) => String(n).padStart(4, '0')
const kb = (n) => `${(n / 1024).toFixed(0)}kb`
const mb = (n) => `${(n / 1024 / 1024).toFixed(2)}MB`

async function extractMasters() {
  await mkdir(TMP, { recursive: true })

  const existing = existsSync(TMP) ? (await readdir(TMP)).filter((f) => f.endsWith('.png')) : []
  if (existing.length === FRAME_COUNT && !process.argv.includes('--force')) {
    console.log(`· masters cached (${FRAME_COUNT} frames) — skipping extract`)
    return
  }

  await rm(TMP, { recursive: true, force: true })
  await mkdir(TMP, { recursive: true })

  // One ffmpeg pass. select= keeps only the 60 frames we want, in order.
  const wanted = Array.from({ length: FRAME_COUNT }, (_, i) => sourceIndex(i))
  const expr = wanted.map((n) => `eq(n\\,${n})`).join('+')

  console.log(`· extracting ${FRAME_COUNT} master frames from 4K source…`)
  await run('ffmpeg', [
    '-v', 'error',
    '-i', SOURCE,
    '-vf', `select='${expr}'`,
    '-vsync', '0',
    '-frames:v', String(FRAME_COUNT),
    path.join(TMP, 'master_%04d.png'),
  ])

  const got = (await readdir(TMP)).filter((f) => f.endsWith('.png'))
  if (got.length !== FRAME_COUNT) {
    throw new Error(`expected ${FRAME_COUNT} master frames, got ${got.length}`)
  }
  console.log(`  ✓ ${got.length} masters`)
}

async function encodeTiers() {
  const report = []

  for (const tier of TIERS) {
    const avifDir = path.join(OUT, tier.name, 'avif')
    const webpDir = path.join(OUT, tier.name, 'webp')
    await mkdir(avifDir, { recursive: true })
    await mkdir(webpDir, { recursive: true })

    let avifBytes = 0
    let webpBytes = 0

    for (let i = 0; i < FRAME_COUNT; i++) {
      // ffmpeg numbers its output from 1
      const master = path.join(TMP, `master_${pad(i + 1)}.png`)

      const base = sharp(master).resize({
        width: tier.width,
        fit: 'inside',
        kernel: 'lanczos3',
      })

      const avif = await base
        .clone()
        .avif({ quality: tier.avifQuality, effort: 6, chromaSubsampling: '4:2:0' })
        .toBuffer()

      const webp = await base
        .clone()
        .webp({ quality: tier.webpQuality, effort: 5 })
        .toBuffer()

      await writeFile(path.join(avifDir, `${pad(i)}.avif`), avif)
      await writeFile(path.join(webpDir, `${pad(i)}.webp`), webp)

      avifBytes += avif.length
      webpBytes += webp.length
    }

    report.push({ tier: tier.name, width: tier.width, avifBytes, webpBytes })
    console.log(
      `  ✓ ${tier.name} @${tier.width}px  avif ${mb(avifBytes)} (${kb(avifBytes / FRAME_COUNT)}/frame)  webp ${mb(webpBytes)}`,
    )
  }

  return report
}

/** Poster + social card, taken from the finished-roof frame. */
async function buildStills() {
  const last = path.join(TMP, `master_${pad(FRAME_COUNT)}.png`)
  const pub = path.join(ROOT, 'public')
  await mkdir(pub, { recursive: true })

  await sharp(last).resize({ width: 1200, height: 630, fit: 'cover', position: 'centre' })
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(path.join(pub, 'og.jpg'))

  // Section imagery, pulled from the same clip so it stays visually continuous.
  const stills = path.join(pub, 'stills')
  await mkdir(stills, { recursive: true })
  for (const [name, idx] of [['bare', 1], ['mid', 30], ['finished', FRAME_COUNT]]) {
    await sharp(path.join(TMP, `master_${pad(idx)}.png`))
      .resize({ width: 1600 })
      .avif({ quality: 50, effort: 6 })
      .toFile(path.join(stills, `${name}.avif`))
    await sharp(path.join(TMP, `master_${pad(idx)}.png`))
      .resize({ width: 1600 })
      .webp({ quality: 72 })
      .toFile(path.join(stills, `${name}.webp`))
  }
  console.log('  ✓ og.jpg + 3 section stills')
}

async function main() {
  if (!existsSync(SOURCE)) throw new Error(`source video not found: ${SOURCE}`)

  console.time('build-frames')
  await rm(OUT, { recursive: true, force: true })

  await extractMasters()
  console.log('· encoding tiers…')
  const report = await encodeTiers()
  await buildStills()

  await writeFile(
    path.join(OUT, 'manifest.json'),
    JSON.stringify(
      {
        frameCount: FRAME_COUNT,
        sourceFrames: Array.from({ length: FRAME_COUNT }, (_, i) => sourceIndex(i)),
        tiers: TIERS.map((t) => ({ name: t.name, width: t.width })),
        generated: new Date().toISOString(),
      },
      null,
      2,
    ),
  )

  console.log('\n  total shipped per visitor (one tier only, avif):')
  for (const r of report) console.log(`    ${r.tier}: ${mb(r.avifBytes)}`)
  console.timeEnd('build-frames')
}

main().catch((err) => {
  console.error('\n✗ build-frames failed:', err.message)
  process.exit(1)
})
