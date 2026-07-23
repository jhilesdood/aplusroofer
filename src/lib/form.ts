/**
 * Multi-step lead form: validation on blur, error text next to the field,
 * focus moved to the first invalid input, and a real loading -> success/error
 * cycle around submitLead().
 */

import { submitLead, type Lead } from './submitLead'

type Rule = { test: (v: string, form: HTMLFormElement) => boolean; msg: string }

const rules: Record<string, Rule> = {
  reason: {
    test: (_v, form) => !!form.querySelector<HTMLInputElement>('input[name="reason"]:checked'),
    msg: 'Pick the option that fits best.',
  },
  address: { test: (v) => v.trim().length > 3, msg: 'Enter the street address.' },
  city: { test: (v) => v.trim().length > 1, msg: 'Enter the city.' },
  name: { test: (v) => v.trim().length > 1, msg: 'Enter your name.' },
  phone: {
    test: (v) => (v.replace(/\D/g, '').length >= 10),
    msg: 'Enter a 10-digit phone number.',
  },
  email: {
    test: (v) => v.trim() === '' || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()),
    msg: 'That email does not look right.',
  },
}

const FIELDS_BY_STEP: string[][] = [['reason'], ['address', 'city'], ['name', 'phone', 'email']]

export function initLeadForm() {
  const form = document.querySelector<HTMLFormElement>('[data-lead-form]')
  if (!form) return

  const steps = Array.from(form.querySelectorAll<HTMLElement>('[data-step]'))
  const bar = form.querySelector<HTMLElement>('[data-form-bar]')
  const done = form.querySelector<HTMLElement>('[data-form-done]')
  const fail = form.querySelector<HTMLElement>('[data-form-fail]')
  const stepsWrap = form.querySelector<HTMLElement>('[data-form-steps]')
  let current = 0

  const showError = (field: string, msg: string) => {
    const slot = form.querySelector<HTMLElement>(`[data-err="${field}"]`)
    if (slot) slot.textContent = msg
    const input = form.querySelector<HTMLInputElement>(`[name="${field}"]`)
    if (input && msg) input.setAttribute('aria-invalid', 'true')
    else input?.removeAttribute('aria-invalid')
  }

  const validate = (field: string): boolean => {
    const rule = rules[field]
    if (!rule) return true
    const input = form.querySelector<HTMLInputElement>(`[name="${field}"]`)
    const ok = rule.test(input?.value ?? '', form)
    showError(field, ok ? '' : rule.msg)
    return ok
  }

  // Validate on blur, never on keystroke — correcting mid-typing is hostile.
  form.querySelectorAll<HTMLInputElement>('input[name]').forEach((input) => {
    input.addEventListener('blur', () => {
      if (input.type === 'radio') return
      // An empty field the user has not engaged with yet is not an error —
      // it is just the next thing to fill in. Advancing runs the full check.
      if (!input.value.trim() && input.getAttribute('aria-invalid') !== 'true') return
      validate(input.name)
    })
    input.addEventListener('input', () => {
      if (input.getAttribute('aria-invalid') === 'true') validate(input.name)
    })
  })

  form.querySelectorAll<HTMLInputElement>('input[name="reason"]').forEach((r) =>
    r.addEventListener('change', () => showError('reason', '')),
  )

  const paint = () => {
    steps.forEach((s, i) => s.classList.toggle('is-active', i === current))
    if (bar) bar.style.width = `${((current + 1) / steps.length) * 100}%`
  }

  /** Height of the fixed header, plus breathing room. */
  const HEADER_CLEARANCE = 96

  const go = (next: number) => {
    current = Math.max(0, Math.min(steps.length - 1, next))
    paint()

    // Steps differ in height, so advancing can leave the form straddling the
    // fixed header. Pull it back into the clear before moving focus.
    const box = form.getBoundingClientRect()
    if (box.top < HEADER_CLEARANCE) {
      window.scrollTo({
        top: window.scrollY + box.top - HEADER_CLEARANCE - 16,
        behavior: 'smooth',
      })
    }

    const first = steps[current].querySelector<HTMLElement>('input, button')
    first?.focus({ preventScroll: true })
  }

  const validateStep = (i: number): boolean => {
    const fields = FIELDS_BY_STEP[i] ?? []
    let ok = true
    let firstBad: string | null = null
    for (const f of fields) {
      if (!validate(f)) {
        ok = false
        firstBad ??= f
      }
    }
    if (firstBad) {
      form.querySelector<HTMLInputElement>(`[name="${firstBad}"]`)?.focus({ preventScroll: true })
    }
    return ok
  }

  form.querySelectorAll<HTMLButtonElement>('[data-next]').forEach((b) =>
    b.addEventListener('click', () => {
      if (validateStep(current)) go(current + 1)
    }),
  )

  form.querySelectorAll<HTMLButtonElement>('[data-back]').forEach((b) =>
    b.addEventListener('click', () => go(current - 1)),
  )

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    if (!validateStep(current)) return

    const btn = form.querySelector<HTMLButtonElement>('[data-submit]')
    const label = btn?.textContent ?? ''
    if (btn) {
      btn.disabled = true
      btn.textContent = 'Sending…'
    }
    fail?.setAttribute('hidden', '')

    const fd = new FormData(form)
    const lead: Lead = {
      reason: String(fd.get('reason') ?? ''),
      address: String(fd.get('address') ?? ''),
      city: String(fd.get('city') ?? ''),
      name: String(fd.get('name') ?? ''),
      phone: String(fd.get('phone') ?? ''),
      email: String(fd.get('email') ?? ''),
    }

    try {
      await submitLead(lead)
      stepsWrap?.setAttribute('hidden', '')
      done?.removeAttribute('hidden')
      if (bar) bar.style.width = '100%'
      done?.querySelector('h3')?.focus?.()
    } catch {
      fail?.removeAttribute('hidden')
      if (btn) {
        btn.disabled = false
        btn.textContent = label
      }
    }
  })

  paint()
}
