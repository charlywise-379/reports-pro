// Parámetros de campaña (first touch) que manda el frontend al registrarse. Se limpian antes de guardarlos en el
// user_metadata de Supabase Auth: solo las claves conocidas, strings cortos y sin caracteres raros.
const KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid']
const SAFE = /^[\w\-.~%+:]+$/

export function sanitizeCampaign(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  for (const k of KEYS) {
    const v = (raw as Record<string, unknown>)[k]
    if (typeof v !== 'string') continue
    const t = v.trim().slice(0, 200)
    if (t && SAFE.test(t)) out[k] = t
  }
  return out
}
