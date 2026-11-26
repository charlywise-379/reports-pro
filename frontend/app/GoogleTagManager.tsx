'use client'
// Google Tag Manager en landing, flujo de registro/checkout y área autenticada (dashboard, cuenta, onboarding).
// NO se carga en /operations (panel interno): ahí no queremos medir al equipo ni mezclar su tráfico con el de clientes.
// Se usa el snippet estándar de GTM (dataLayer.push gtm.start + gtm.js) y no el de gtag.js: sin el evento
// `gtm.js` inicial el contenedor no dispara sus disparadores de "Page View". Las navegaciones internas del
// App Router las cubre el disparador "History Change" configurado dentro del contenedor.
import Script from 'next/script'
import { usePathname } from 'next/navigation'

export const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID || 'GTM-K723Z2XH'

export default function GoogleTagManager() {
  const pathname = usePathname()
  if (!GTM_ID || pathname?.startsWith('/operations')) return null

  return (
    <>
      <Script id="gtm" strategy="afterInteractive">{`
window.dataLayer = window.dataLayer || [];
window.dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});
var f = document.getElementsByTagName('script')[0], j = document.createElement('script');
j.async = true; j.src = 'https://www.googletagmanager.com/gtm.js?id=${GTM_ID}';
f.parentNode.insertBefore(j, f);
`}</Script>
      <noscript>
        <iframe
          src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
          height="0"
          width="0"
          style={{ display: 'none', visibility: 'hidden' }}
          title="Google Tag Manager"
        />
      </noscript>
    </>
  )
}
