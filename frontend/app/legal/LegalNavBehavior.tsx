'use client'
import { useEffect } from 'react'

// Barra de la landing en las páginas legales: sombra al hacer scroll y menú móvil (misma lógica que HomeBehavior).
export default function LegalNavBehavior() {
  useEffect(() => {
    const nav = document.getElementById('nav'), burger = document.getElementById('burger')
    const onScroll = () => nav?.classList.toggle('scr', scrollY > 8)
    const toggle = () => { if (!nav || !burger) return; const o = nav.classList.toggle('open'); burger.setAttribute('aria-expanded', String(o)) }
    const close = () => { nav?.classList.remove('open'); burger?.setAttribute('aria-expanded', 'false') }
    const links = Array.from(document.querySelectorAll('#mpanel a'))
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll()
    burger?.addEventListener('click', toggle); links.forEach(a => a.addEventListener('click', close))
    return () => { window.removeEventListener('scroll', onScroll); burger?.removeEventListener('click', toggle); links.forEach(a => a.removeEventListener('click', close)) }
  }, [])
  return null
}
