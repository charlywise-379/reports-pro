import Link from 'next/link'
import { LandingFooter, LandingHeader } from '../_landing/LandingChrome'
import LegalNavBehavior from './LegalNavBehavior'
import '../_landing/home.css'
import { landingFontClasses } from '../_landing/landingFonts'
import './legal.css'

// Armazón de las páginas legales: barra y pie de la landing y contenido tipográfico con su identidad (claro, Inter Tight).
export default function LegalShell({ title, updated, other, children }: {
  title: string
  updated: string
  other: { href: string; label: string }
  children: React.ReactNode
}) {
  return (
    <>
      <div className={`lp js ${landingFontClasses}`}>
        <LandingHeader />
        <main>
          <section className="legal-hero">
            <div className="wrap">
              <span className="mod-tag">Legal</span>
              <h1>{title}</h1>
              <div className="legal-meta"><span>Última actualización: {updated}</span><i aria-hidden="true" /><span>Social Networks de México, S.A. de C.V.</span></div>
            </div>
          </section>
          <div className="legal-doc">
            <div className="wrap">
              <article className="paper legal-body">{children}</article>
              <nav className="legal-more" aria-label="Más información legal">
                <Link href="/">← Volver al inicio</Link>
                <Link className="next" href={other.href}>{other.label} →</Link>
              </nav>
            </div>
          </div>
        </main>
        <LandingFooter />
      </div>
      <LegalNavBehavior />
    </>
  )
}
