// Medición de campaña (first touch): guarda utm_*, gclid y fbclid de la PRIMERA visita con campaña, en localStorage
// de primera parte con caducidad de 90 días, para adjuntarlos a los eventos de registro, brief y checkout.
// Solo parámetros de la URL de anuncios (no datos personales). Sin base de datos ni dependencias.

export const CAMPAIGN_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid'] as const
export type CampaignParams = Partial<Record<(typeof CAMPAIGN_KEYS)[number], string>>
export interface CampaignStorage { getItem(k: string): string | null; setItem(k: string, v: string): void }

export const CAMPAIGN_TTL_MS = 90 * 24 * 60 * 60 * 1000
const STORAGE_KEY = 'omni_campaign_ft'
const MAX_LEN = 200
const SAFE = /^[\w\-.~%+:]+$/

export function parseCampaign(search: string): CampaignParams {
  const out: CampaignParams = {}
  const q = new URLSearchParams(search)
  q.forEach((raw, key) => {
    const k = key.toLowerCase() as (typeof CAMPAIGN_KEYS)[number]
    if (!CAMPAIGN_KEYS.includes(k)) return
    const v = raw.trim().slice(0, MAX_LEN)
    if (v && SAFE.test(v)) out[k] = v
  })
  return out
}

export function readCampaign(storage: CampaignStorage, now = Date.now()): CampaignParams {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const { p, t } = JSON.parse(raw) as { p?: CampaignParams; t?: number }
    if (!p || typeof t !== 'number' || now - t > CAMPAIGN_TTL_MS) return {}
    return parseCampaign(new URLSearchParams(p as Record<string, string>).toString())
  } catch { return {} }
}

/** Guarda la campaña de la URL solo si no hay una vigente (first touch). Devuelve true si guardó. */
export function captureFirstTouch(search: string, storage: CampaignStorage, now = Date.now()): boolean {
  try {
    const found = parseCampaign(search)
    if (!Object.keys(found).length) return false
    if (Object.keys(readCampaign(storage, now)).length) return false
    storage.setItem(STORAGE_KEY, JSON.stringify({ p: found, t: now }))
    return true
  } catch { return false }
}

// ── Atajos para el navegador ────────────────────────────────────────────────
export function captureCampaignFromUrl(): void {
  if (typeof window === 'undefined') return
  try { captureFirstTouch(window.location.search, window.localStorage) } catch { /* modo privado */ }
}
export function getCampaign(): CampaignParams {
  if (typeof window === 'undefined') return {}
  try { return readCampaign(window.localStorage) } catch { return {} }
}

/** A Meta solo van los utm_* (gclid es de Google; fbclid ya viaja en la cookie _fbc del píxel). */
export function metaCampaignParams(c: CampaignParams): Record<string, string> {
  const out: Record<string, string> = {}
  for (const k of CAMPAIGN_KEYS) if (k.startsWith('utm_') && c[k]) out[k] = c[k] as string
  return out
}

export type BriefEventName = 'BriefStarted' | 'BriefCompleted'
/** Evento personalizado de Meta para el brief. event_id estable por usuario+proyecto (deduplica con la Conversions API). */
export function buildBriefEvent(
  eventName: BriefEventName,
  ctx: { userId?: string | null; projectId?: string | null; step?: number },
  campaign: CampaignParams,
) {
  const n = eventName.toLowerCase(), u = ctx.userId || 'anon', p = ctx.projectId || 'main'
  return {
    eventName,
    eventID: `${n}_${u}_${p}`,
    onceKey: `${n}:${u}:${p}`,
    metaParams: { ...(ctx.step ? { step: ctx.step } : {}), ...metaCampaignParams(campaign) } as Record<string, string | number>,
  }
}
