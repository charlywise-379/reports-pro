'use client'
// Tracking de la landing hacia el dataLayer de GTM. No renderiza nada.
//  - Clics: un solo listener global. Enlaces a /register y /login se detectan solos (cta_register_click /
//    cta_login_click) con la sección donde están; cualquier elemento con data-gtm="evento" también dispara.
//    Atributos opcionales: data-gtm-label="..." (qué se clicó).
//  - Controles de la landing nueva (carruseles, FAQ, interruptor de precios): carousel_click, faq_toggle y pricing_toggle.
//  - Secciones: toda <section data-gtm-section="nombre"> dispara landing_section_view al verse (una vez).
//  - Scroll: landing_scroll al llegar a 25/50/75/90 % de la página (una vez cada uno).
//  - Formularios: data-gtm-form="nombre" dispara form_start al enfocar el primer campo (solo el nombre del
//    campo, nunca su valor).
import { useEffect } from 'react'
import { gtmEvent } from '@/lib/gtm'

const SCROLL_MARKS = [25, 50, 75, 90]

function locationOf(el: Element): string {
  const tagged = el.closest('[data-gtm-section]')
  if (tagged) return tagged.getAttribute('data-gtm-section') || 'unknown'
  if (el.closest('header')) return 'header'
  if (el.closest('footer')) return 'footer'
  return 'unknown'
}

export default function LandingTracker() {
  useEffect(() => {
    const t0 = performance.now()
    const secondsSinceLoad = () => Math.round((performance.now() - t0) / 100) / 10

    // ── Clics ──────────────────────────────────────────────
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element | null
      if (!target?.closest) return
      // Controles de la landing nueva: mismos eventos que medía la landing anterior (carousel_click, faq_toggle, pricing_toggle).
      const arrow = target.closest('button.arw') as HTMLElement | null
      if (arrow) { gtmEvent('carousel_click', { location: locationOf(arrow), label: arrow.getAttribute('aria-label') || '' }); return }
      const summary = target.closest('.faq summary') as HTMLElement | null
      if (summary) {
        const wasOpen = (summary.parentElement as HTMLDetailsElement | null)?.open === true
        const q = (summary.textContent || '').replace(/\s+/g, ' ').replace(/^\d+\s*-\s*/, '').trim().slice(0, 40)
        gtmEvent('faq_toggle', { location: locationOf(summary), label: `${wasOpen ? 'cerrar' : 'abrir'}_${q}` })
        return
      }
      const priceCtl = target.closest('#sw, .lb') as HTMLElement | null
      if (priceCtl) {
        const annualNow = document.getElementById('sw')?.getAttribute('aria-checked') === 'true'
        const toAnnual = priceCtl.id === 'sw' ? !annualNow : priceCtl.dataset.set === '1'
        if (toAnnual !== annualNow) gtmEvent('pricing_toggle', { location: locationOf(priceCtl), label: toAnnual ? 'a_anual' : 'a_mensual' })
        return
      }
      const tagged = target.closest('[data-gtm]') as HTMLElement | null
      const link = target.closest('a') as HTMLAnchorElement | null
      const location = locationOf(tagged || link || target)
      const text = ((tagged || link)?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40)

      if (tagged) {
        gtmEvent(tagged.dataset.gtm as string, { location, label: tagged.dataset.gtmLabel || text })
        return
      }
      if (!link) return
      const href = link.getAttribute('href') || ''
      if (href.startsWith('/register')) gtmEvent('cta_register_click', { location, label: text })
      else if (href.startsWith('/login')) gtmEvent('cta_login_click', { location, label: text })
      else if (href.startsWith('#')) gtmEvent('landing_nav_click', { location, label: text, target: href })
      else if (/facebook|instagram/.test(href)) gtmEvent('social_click', { location, network: /facebook/.test(href) ? 'facebook' : 'instagram' })
    }

    // ── Secciones vistas ───────────────────────────────────
    const seen = new Set<string>()
    const sections = Array.from(document.querySelectorAll('[data-gtm-section]'))
    const io = new IntersectionObserver(entries => {
      for (const en of entries) {
        if (!en.isIntersecting) continue
        const name = en.target.getAttribute('data-gtm-section') || ''
        if (!name || seen.has(name)) continue
        seen.add(name)
        gtmEvent('landing_section_view', { section: name, order: sections.indexOf(en.target) + 1, seconds: secondsSinceLoad() })
        io.unobserve(en.target)
      }
    }, { threshold: 0.35 })
    sections.forEach(s => io.observe(s))

    // ── Profundidad de scroll ──────────────────────────────
    const hit = new Set<number>()
    const onScroll = () => {
      const doc = document.documentElement
      const max = doc.scrollHeight - window.innerHeight
      if (max <= 0) return
      const pct = (window.scrollY / max) * 100
      for (const mark of SCROLL_MARKS) {
        if (pct >= mark && !hit.has(mark)) {
          hit.add(mark)
          gtmEvent('landing_scroll', { percent: mark, seconds: secondsSinceLoad() })
        }
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })

    // ── Inicio de formularios ──────────────────────────────
    const started = new Set<string>()
    const onFocusIn = (e: FocusEvent) => {
      const el = e.target as HTMLElement | null
      const form = el?.closest?.('[data-gtm-form]')
      const name = form?.getAttribute('data-gtm-form')
      if (!form || !name || started.has(name)) return
      started.add(name)
      gtmEvent('form_start', { form: name, field: (el as HTMLInputElement).placeholder || (el as HTMLInputElement).name || el?.tagName.toLowerCase() })
    }

    // Fase de captura: se lee el DOM antes de que React procese el clic y re-renderice, así data-gtm-label
    // describe la acción que se hizo (p. ej. abrir/cerrar) y no el estado resultante.
    document.addEventListener('click', onClick, true)
    document.addEventListener('focusin', onFocusIn)
    return () => {
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('focusin', onFocusIn)
      window.removeEventListener('scroll', onScroll)
      io.disconnect()
    }
  }, [])

  return null
}
