export interface Lead {
  reason: string
  address: string
  city: string
  name: string
  phone: string
  email?: string
  /** Set automatically — useful for attribution once a real endpoint exists. */
  submittedAt?: string
  pageUrl?: string
}

/**
 * ─────────────────────────────────────────────────────────────
 *  TODO: point this at a real destination before launch.
 * ─────────────────────────────────────────────────────────────
 *
 * The form UI is complete — validation, loading, success and error states all
 * work against this one function. Wiring it up is a single-line change:
 *
 *   Formspree      ENDPOINT = 'https://formspree.io/f/<your-id>'
 *   Netlify Forms  add `netlify` to the <form> and delete this fetch
 *   Resend / API   POST to your own /api/lead route
 *   CRM            JobNimbus, AccuLynx, Salesforce, etc.
 *
 * Until then it resolves after a short delay so the success state is testable.
 */
const ENDPOINT = '' // <- set me

export async function submitLead(data: Lead): Promise<void> {
  const payload: Lead = {
    ...data,
    submittedAt: new Date().toISOString(),
    pageUrl: location.href,
  }

  if (!ENDPOINT) {
    // Stub mode. Logs the payload so the shape is easy to verify.
    console.info('[submitLead] no ENDPOINT configured — payload was:', payload)
    await new Promise((r) => setTimeout(r, 900))
    return
  }

  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  })

  if (!res.ok) throw new Error(`Lead submission failed: ${res.status}`)
}
