/**
 * Scroll orchestration: Lenis for feel, ScrollTrigger for the hero pin.
 *
 * Reduced motion takes a completely different path — no pin, no scrub, no
 * smoothing. The hero renders the finished roof as a still and every copy beat
 * is visible at once. That branch is decided once, here.
 */

import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { HeroSequence, FRAME_COUNT } from './hero-sequence'

gsap.registerPlugin(ScrollTrigger)

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function initSmoothScroll() {
  if (prefersReducedMotion()) return null

  const lenis = new Lenis({
    duration: 1.05,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
    // Native scrolling on touch feels better than emulated momentum.
    syncTouch: false,
  })

  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((time) => lenis.raf(time * 1000))
  gsap.ticker.lagSmoothing(0)

  // Anchor links have to go through Lenis or they fight each other.
  document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href')
      if (!id || id === '#') return
      const el = document.querySelector(id)
      if (!el) return
      e.preventDefault()
      lenis.scrollTo(el as HTMLElement, { offset: -80 })
    })
  })

  return lenis
}

export async function initHero(seq: HeroSequence) {
  const hero = document.querySelector<HTMLElement>('[data-hero]')
  const stage = document.querySelector<HTMLElement>('[data-hero-stage]')
  const rail = document.querySelector<HTMLElement>('[data-hero-rail]')
  const scrollCue = document.querySelector<HTMLElement>('[data-hero-scroll]')
  const sub = document.querySelector<HTMLElement>('[data-hero-sub]')
  const beats = Array.from(document.querySelectorAll<HTMLElement>('[data-beat]'))
  if (!hero || !stage) return

  // ── reduced motion: static finished roof, everything visible ──
  if (prefersReducedMotion()) {
    await seq.showStatic(FRAME_COUNT - 1)
    beats.forEach((b) => {
      b.style.opacity = '1'
      b.removeAttribute('aria-hidden')
    })
    return
  }

  await seq.init()

  const last = FRAME_COUNT - 1

  // Beat i owns progress >= its threshold. Driven off the same progress value
  // as the scrub so the copy and the roof can never disagree — separate
  // ScrollTriggers with `top+=%` would measure against the element height
  // (320vh) rather than the scroll range (220vh) and the last beat would
  // never fire.
  const BEAT_AT = [0, 0.3, 0.74]
  let activeBeat = -1

  const showBeat = (i: number) => {
    if (i === activeBeat) return
    activeBeat = i
    beats.forEach((b, j) => {
      const on = j === i
      gsap.to(b, {
        opacity: on ? 1 : 0,
        y: on ? 0 : j < i ? -24 : 28,
        duration: 0.5,
        ease: 'power2.out',
        overwrite: true,
      })
      if (on) b.removeAttribute('aria-hidden')
      else b.setAttribute('aria-hidden', 'true')
    })
  }

  beats.forEach((b, i) => gsap.set(b, { opacity: i === 0 ? 1 : 0, y: i === 0 ? 0 : 28 }))
  showBeat(0)

  ScrollTrigger.create({
    trigger: hero,
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate: (self) => {
      const p = self.progress

      let beat = 0
      for (let i = BEAT_AT.length - 1; i >= 0; i--) {
        if (p >= BEAT_AT[i]) { beat = i; break }
      }
      showBeat(beat)

      // ── frame scrub ──
      // Hold on frame 0 through the intro, run the install across the middle,
      // then hold the finished roof for the payoff.
      let f: number
      if (p < 0.08) f = 0
      else if (p < 0.72) f = ((p - 0.08) / 0.64) * (last * 0.88)
      else if (p < 0.9) f = last * 0.88 + ((p - 0.72) / 0.18) * (last * 0.12)
      else f = last
      seq.target = Math.max(0, Math.min(last, f))

      // Settle: the frame eases from slightly over-scaled to rest.
      seq.scale = gsap.utils.interpolate(1.06, 1.0, gsap.utils.clamp(0, 1, p / 0.9))
      seq.invalidate()

      // The vignette tightens through the middle, then opens for the reveal.
      const vig = p < 0.9
        ? gsap.utils.interpolate(118, 104, p / 0.9)
        : gsap.utils.interpolate(104, 132, (p - 0.9) / 0.1)
      stage.style.setProperty('--vig-x', `${vig}%`)
      stage.style.setProperty('--vig-y', `${vig * 0.73}%`)

      if (rail) rail.style.width = `${p * 100}%`
      if (scrollCue) scrollCue.style.opacity = String(gsap.utils.clamp(0, 1, 1 - p / 0.12))
    },
  })

  // Supporting copy: visible at rest, recedes while the roof installs, then
  // returns for the payoff. Driven off the same progress value for the same
  // reason as the beats above.
  if (sub) {
    gsap.set(sub, { opacity: 1, y: 0 })

    // Narrow screens keep the CTA on screen the whole way: the copy is
    // bottom-aligned there, so fading it out would leave half the hero blank.
    const wide = window.matchMedia('(min-width: 861px)')

    ScrollTrigger.create({
      trigger: hero,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: (self) => {
        if (!wide.matches) {
          sub.style.opacity = '1'
          sub.style.transform = 'none'
          sub.style.pointerEvents = 'auto'
          return
        }
        const p = self.progress
        let o: number
        if (p < 0.14) o = 1 - p / 0.14
        else if (p < 0.8) o = 0
        else o = Math.min(1, (p - 0.8) / 0.12)
        sub.style.opacity = String(o)
        sub.style.transform = `translateY(${(1 - o) * 16}px)`
        sub.style.pointerEvents = o > 0.5 ? 'auto' : 'none'
      },
    })
  }
}

/** Staggered reveals for everything below the hero. */
export function initReveals() {
  const items = document.querySelectorAll<HTMLElement>('[data-reveal]')
  if (!items.length) return

  if (prefersReducedMotion()) {
    items.forEach((el) => el.classList.add('is-in'))
    return
  }

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        const el = entry.target as HTMLElement
        const group = el.closest('[data-reveal-group]')
        const siblings = group ? Array.from(group.querySelectorAll('[data-reveal]')) : [el]
        const i = Math.max(0, siblings.indexOf(el))
        el.style.transitionDelay = `${Math.min(i * 70, 350)}ms`
        el.classList.add('is-in')
        io.unobserve(el)
      })
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.12 },
  )

  items.forEach((el) => io.observe(el))
}

/** Header goes solid once the hero starts moving; call bar appears with it. */
export function initChrome() {
  const hdr = document.querySelector<HTMLElement>('[data-hdr]')
  const callbar = document.querySelector<HTMLElement>('[data-callbar]')

  const update = () => {
    const y = window.scrollY
    hdr?.classList.toggle('is-stuck', y > 40)
    callbar?.classList.toggle('is-in', y > window.innerHeight * 0.6)
  }

  update()
  window.addEventListener('scroll', update, { passive: true })
}
