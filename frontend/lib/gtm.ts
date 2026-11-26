// Google Tag Manager: helper para empujar eventos al dataLayer. El contenedor se carga en app/GoogleTagManager.tsx.
// - Si GTM no cargó (bloqueador, /operations), `dataLayer` solo acumula en memoria: no rompe la página.
// - Enviar únicamente datos de navegación/uso (paso, plan, conteos). Nunca el contenido que escribe el usuario
//   (nombres de competidores, URLs, correos) para no mandar información del negocio a terceros.

type DataLayerValue = string | number | boolean | undefined
declare global {
  interface Window { dataLayer?: Record<string, unknown>[] }
}

export function gtmEvent(event: string, params: Record<string, DataLayerValue> = {}): void {
  if (typeof window === 'undefined') return
  try {
    window.dataLayer = window.dataLayer || []
    window.dataLayer.push({ event, ...params })
  } catch { /* el tracking nunca debe romper la UI */ }
}
