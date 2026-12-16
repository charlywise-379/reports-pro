'use client'
import { useEffect } from 'react'
import { gtmEvent } from '@/lib/gtm'

const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL || 'https://reports-pro-production.up.railway.app'
const SUBJECT: Record<string, string> = {
  radar: 'Avísame cuando esté disponible: Radar de Ciberseguridad Empresarial',
  salud: 'Avísame cuando esté disponible: Salud Corporativa para RRHH',
  perfil: 'Avísame cuando esté disponible: Perfil Clave Ejecutivo',
}

// Interacciones de la landing nueva (opción A), portadas tal cual del mockup aprobado: entradas escalonadas, navegación,
// parallax 3D del hero, carruseles, interruptor de pago anual, FAQ de una abierta a la vez y formulario de contacto.
// A diferencia del mockup, el formulario SÍ envía el mensaje (POST /api/contact, el mismo endpoint de la landing anterior).
export default function HomeBehavior() {
  useEffect(() => {
    const cleanups: (() => void)[] = []
    const on = <K extends keyof WindowEventMap>(t: K, fn: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => {
      window.addEventListener(t, fn as EventListener, o); cleanups.push(() => window.removeEventListener(t, fn as EventListener, o))
    }
    const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null
    const reduce = !!window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches

    // Entradas escalonadas
    const els = Array.from(document.querySelectorAll<HTMLElement>('.lp .rv'))
    let io: IntersectionObserver | null = null
    if ('IntersectionObserver' in window && !reduce) {
      io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io?.unobserve(e.target) } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 })
      els.forEach(el => io!.observe(el))
    } else els.forEach(el => el.classList.add('in'))
    const t1 = setTimeout(() => els.forEach(el => { if (el.getBoundingClientRect().top < innerHeight) el.classList.add('in') }), 1500)
    cleanups.push(() => { io?.disconnect(); clearTimeout(t1) })

    // Navegación
    const nav = byId('nav'), burger = byId('burger'), stage = byId('stage'), shot = byId('shot')
    let ticking = false
    const parallax = () => {
      if (reduce || ticking || !stage || !shot) return
      ticking = true
      requestAnimationFrame(() => {
        const r = stage.getBoundingClientRect(), vh = innerHeight
        const p = Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.9)))
        shot.style.setProperty('--rx', (14 - 14 * p).toFixed(2) + 'deg')
        shot.style.setProperty('--sc', (0.94 + 0.06 * p).toFixed(3))
        shot.style.setProperty('--by', (-20 * p).toFixed(1) + 'px')
        shot.style.setProperty('--cy', (30 - 50 * p).toFixed(1) + 'px')
        ticking = false
      })
    }
    const onScroll = () => { nav?.classList.toggle('scr', scrollY > 8); parallax() }
    const toggleBurger = () => { if (!nav || !burger) return; const o = nav.classList.toggle('open'); burger.setAttribute('aria-expanded', String(o)) }
    burger?.addEventListener('click', toggleBurger); cleanups.push(() => burger?.removeEventListener('click', toggleBurger))
    const closeNav = () => { nav?.classList.remove('open'); burger?.setAttribute('aria-expanded', 'false') }
    const panelLinks = Array.from(document.querySelectorAll('#mpanel a'))
    panelLinks.forEach(a => a.addEventListener('click', closeNav)); cleanups.push(() => panelLinks.forEach(a => a.removeEventListener('click', closeNav)))
    on('scroll', onScroll, { passive: true }); on('resize', parallax); onScroll()

    // Carruseles
    const rails = Array.from(document.querySelectorAll<HTMLElement>('.lp .rail'))
    const railState = (rail: HTMLElement) => document.querySelectorAll<HTMLButtonElement>(`[data-rail="${rail.id}"]`).forEach(b => {
      const d = Number(b.dataset.dir)
      b.disabled = d < 0 ? rail.scrollLeft < 4 : rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 4
    })
    rails.forEach(rail => { const fn = () => railState(rail); rail.addEventListener('scroll', fn, { passive: true }); cleanups.push(() => rail.removeEventListener('scroll', fn)); railState(rail) })
    const arrows = Array.from(document.querySelectorAll<HTMLButtonElement>('.lp .arw'))
    arrows.forEach(b => {
      const fn = () => {
        const rail = byId(b.dataset.rail || ''); const card = rail?.children[0] as HTMLElement | undefined
        if (!rail || !card) return
        rail.scrollBy({ left: (card.getBoundingClientRect().width + 20) * Number(b.dataset.dir), behavior: reduce ? 'auto' : 'smooth' })
      }
      b.addEventListener('click', fn); cleanups.push(() => b.removeEventListener('click', fn))
    })

    // Precios: interruptor de pago anual
    const pricing = byId('pricing'), sw = byId('sw')
    const labels = Array.from(pricing?.querySelectorAll<HTMLElement>('.lb') ?? [])
    const setAnnual = (annual: boolean) => {
      pricing?.classList.toggle('annual', annual); sw?.setAttribute('aria-checked', String(annual))
      labels.forEach(l => l.classList.toggle('on', (Number(l.dataset.set) === 1) === annual))
    }
    const swClick = () => setAnnual(sw?.getAttribute('aria-checked') !== 'true')
    sw?.addEventListener('click', swClick); cleanups.push(() => sw?.removeEventListener('click', swClick))
    labels.forEach(l => { const fn = () => setAnnual(Number(l.dataset.set) === 1); l.addEventListener('click', fn); cleanups.push(() => l.removeEventListener('click', fn)) })

    // FAQ: solo una abierta a la vez
    const dets = Array.from(document.querySelectorAll<HTMLDetailsElement>('.lp .faq details'))
    dets.forEach(d => { const fn = () => { if (d.open) dets.forEach(o => { if (o !== d) o.open = false }) }; d.addEventListener('toggle', fn); cleanups.push(() => d.removeEventListener('toggle', fn)) })

    // "Avísame" -> asunto del formulario
    const subj = byId<HTMLInputElement>('f-a')
    Array.from(document.querySelectorAll<HTMLElement>('[data-subject]')).forEach(a => {
      const fn = () => { if (subj) subj.value = SUBJECT[a.dataset.subject || ''] ?? ''; setTimeout(() => byId<HTMLInputElement>('f-n')?.focus({ preventScroll: true }), 700) }
      a.addEventListener('click', fn); cleanups.push(() => a.removeEventListener('click', fn))
    })

    // Formulario de contacto (envío real)
    const form = byId<HTMLFormElement>('cform'), send = byId<HTMLButtonElement>('fsend'), msg = byId('fmsg'), err = byId('ferr')
    const fields = Array.from(form?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input,textarea') ?? [])
    const onSubmit = async (e: Event) => {
      e.preventDefault()
      if (!form || !send || !msg || !err) return
      err.style.display = 'none'
      let bad: HTMLElement | null = null
      fields.forEach(f => { const ok = f.checkValidity() && (!f.required || f.value.trim() !== ''); f.parentElement?.classList.toggle('err', !ok); if (!ok && !bad) bad = f })
      if (bad) { (bad as HTMLElement).focus(); return }
      const v = (id: string) => (byId<HTMLInputElement>(id)?.value ?? '').trim()
      send.disabled = true; send.textContent = 'Enviando...'; msg.textContent = ''; msg.className = 'fmsg'
      try {
        const res = await fetch(`${BACKEND}/api/contact`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: v('f-n'), email: v('f-c'), message: `${v('f-a') ? `Asunto: ${v('f-a')}\n` : ''}${v('f-t') ? `Teléfono: ${v('f-t')}\n\n` : ''}${v('f-m')}` }),
        })
        if (!res.ok) throw new Error(String(res.status))
        gtmEvent('contact_submit')
        form.reset(); msg.className = 'fmsg ok'
        msg.innerHTML = '<b>¡Listo!</b> Recibimos tu mensaje, te respondemos a la brevedad.'
      } catch (e2) {
        gtmEvent('contact_error', { status: Number((e2 as Error).message) || 0 })
        err.style.display = 'block'
      } finally {
        send.disabled = false; send.textContent = 'Enviar'
      }
    }
    form?.addEventListener('submit', onSubmit); cleanups.push(() => form?.removeEventListener('submit', onSubmit))
    fields.forEach(f => { const fn = () => f.parentElement?.classList.remove('err'); f.addEventListener('input', fn); cleanups.push(() => f.removeEventListener('input', fn)) })

    return () => cleanups.forEach(fn => fn())
  }, [])
  return null
}
