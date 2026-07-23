/**
 * Scroll-scrubbed frame sequence player.
 *
 * The clip runs bare decking -> finished architectural shingles across 60
 * frames, so scrolling the hero literally installs the roof. Design goals,
 * in priority order:
 *
 *  1. Never show a blank canvas. Frame 0 paints the moment it decodes and we
 *     always fall back to the nearest decoded frame while others stream in.
 *  2. Decode off the main thread (createImageBitmap) so scrolling stays at 60fps.
 *  3. Ship exactly one resolution tier — chosen from viewport + DPR.
 */

const FRAME_COUNT = 60

type Tier = 'sm' | 'md' | 'lg'

function pickTier(): Tier {
  const w = window.innerWidth * Math.min(window.devicePixelRatio || 1, 2)
  if (w <= 900) return 'sm'
  if (w <= 2100) return 'md'
  return 'lg'
}

/**
 * How many frames to actually fetch.
 *
 * Phones scroll the hero fast and the screen is small, so every second frame
 * is indistinguishable from all sixty — and it halves the largest asset on the
 * page. Data-saver and slow connections get the same treatment regardless of
 * screen size.
 */
function pickStride(tier: Tier): number {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } })
    .connection
  if (c?.saveData) return 4
  if (c?.effectiveType && /^(slow-)?2g$/.test(c.effectiveType)) return 4
  if (c?.effectiveType === '3g') return 2
  return tier === 'sm' ? 2 : 1
}

const frameUrl = (tier: Tier, fmt: string, i: number) =>
  `/frames/${tier}/${fmt}/${String(i).padStart(4, '0')}.${fmt}`

export class HeroSequence {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private frames: (ImageBitmap | null)[] = new Array(FRAME_COUNT).fill(null)
  private loaded = 0
  private tier: Tier = 'md'
  private fmt: 'avif' | 'webp' = 'avif'
  private stride = 1

  /** Scroll target, 0..FRAME_COUNT-1. Set externally by ScrollTrigger. */
  target = 0
  /** Eased position that actually gets painted. */
  private current = 0
  private lastPainted = -1
  private raf = 0
  private disposed = false

  /** Extra scale applied on top of cover-fit, for the settle-in effect. */
  scale = 1

  onProgress?: (loaded: number, total: number) => void
  onFirstFrame?: () => void

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) throw new Error('2d context unavailable')
    this.ctx = ctx
  }

  /**
   * Settles on a format by decoding the first real frame rather than a magic
   * base64 probe — a malformed probe silently costs every visitor the AVIF
   * saving, and there is no way to notice from the outside.
   */
  private async resolveFormat() {
    try {
      const res = await fetch(frameUrl(this.tier, 'avif', 0), { cache: 'force-cache' })
      if (!res.ok) throw new Error(String(res.status))
      const bmp = await createImageBitmap(await res.blob())
      this.frames[0] = bmp
      this.loaded++
      this.fmt = 'avif'
    } catch {
      this.fmt = 'webp'
    }
  }

  async init() {
    this.tier = pickTier()
    this.stride = pickStride(this.tier)

    this.resize()
    new ResizeObserver(() => this.resize()).observe(this.canvas.parentElement ?? this.canvas)

    // Frame 0 first and alone — it is the poster and the LCP payload. This
    // also decides the format for everything that follows.
    await this.resolveFormat()
    if (!this.frames[0]) await this.load(0)
    this.paint(0)
    this.onFirstFrame?.()

    this.pump()
    this.loop()
  }

  /** Loads the strided frame set, a few at a time, in visual order. */
  private async pump() {
    const CONCURRENCY = 6
    const queue: number[] = []
    for (let i = this.stride; i < FRAME_COUNT; i += this.stride) queue.push(i)
    // Always land on the finished roof, whatever the stride.
    if (queue[queue.length - 1] !== FRAME_COUNT - 1) queue.push(FRAME_COUNT - 1)

    const workers = Array.from({ length: CONCURRENCY }, async () => {
      while (queue.length && !this.disposed) {
        const i = queue.shift()
        if (i === undefined) break
        await this.load(i)
      }
    })
    await Promise.all(workers)
  }

  private async load(i: number) {
    if (this.frames[i]) return
    try {
      const res = await fetch(frameUrl(this.tier, this.fmt, i), { cache: 'force-cache' })
      if (!res.ok) throw new Error(`${res.status}`)
      const blob = await res.blob()
      const bmp = await createImageBitmap(blob)
      if (this.disposed) {
        bmp.close()
        return
      }
      this.frames[i] = bmp
      this.loaded++
      this.onProgress?.(this.loaded, FRAME_COUNT)
      // If we are sitting on this frame, upgrade what is on screen.
      if (Math.round(this.current) === i) this.paint(i)
    } catch {
      /* a dropped frame is survivable — nearestLoaded covers it */
    }
  }

  /** Walks outward from i to find something we can actually draw. */
  private nearestLoaded(i: number): number {
    if (this.frames[i]) return i
    for (let d = 1; d < FRAME_COUNT; d++) {
      if (this.frames[i - d]) return i - d
      if (this.frames[i + d]) return i + d
    }
    return 0
  }

  private resize() {
    const host = this.canvas.parentElement ?? this.canvas
    const rect = host.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = Math.round(rect.width * dpr)
    const h = Math.round(rect.height * dpr)
    if (this.canvas.width === w && this.canvas.height === h) return
    this.canvas.width = w
    this.canvas.height = h
    this.lastPainted = -1
    this.paint(Math.round(this.current))
  }

  private paint(index: number) {
    const i = this.nearestLoaded(index)
    const bmp = this.frames[i]
    if (!bmp) return

    const { width: cw, height: ch } = this.canvas
    this.ctx.clearRect(0, 0, cw, ch)

    // cover-fit, centred, with the settle scale on top
    const s = Math.max(cw / bmp.width, ch / bmp.height) * this.scale
    const dw = bmp.width * s
    const dh = bmp.height * s
    this.ctx.drawImage(bmp, (cw - dw) / 2, (ch - dh) / 2, dw, dh)

    this.lastPainted = i
  }

  private loop = () => {
    if (this.disposed) return
    // Critically damped-ish follow. Decouples paint rate from scroll events.
    this.current += (this.target - this.current) * 0.14
    if (Math.abs(this.target - this.current) < 0.01) this.current = this.target

    const idx = Math.round(this.current)
    if (idx !== this.lastPainted) this.paint(idx)

    this.raf = requestAnimationFrame(this.loop)
  }

  /** Repaint at the current scale without waiting for a frame change. */
  invalidate() {
    this.paint(Math.round(this.current))
  }

  /** Jump straight to a frame with no easing — used for reduced motion. */
  async showStatic(index: number) {
    this.tier = pickTier()
    this.resize()
    await this.resolveFormat()
    await this.load(index)
    this.current = this.target = index
    this.paint(index)
    this.onFirstFrame?.()
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    for (const f of this.frames) f?.close()
    this.frames.fill(null)
  }
}

export { FRAME_COUNT }
