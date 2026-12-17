import type { Metadata } from 'next'
import LandingTracker from './LandingTracker'
import HomeMarkup from './_landing/HomeMarkup'
import HomeBehavior from './_landing/HomeBehavior'
import './_landing/home.css'
import { landingFontClasses } from './_landing/landingFonts'

export const metadata: Metadata = {
  title: 'Omni Reports · Inteligencia con IA para tu empresa',
  description: 'Plataforma de módulos de inteligencia con IA para empresas en México y LATAM. Inteligencia Competitiva disponible hoy; Radar de Ciberseguridad, Salud Corporativa y Perfil Clave, próximamente.',
}

// HOME: landing nueva (opción A del Artifact de landings). La landing anterior vive en /landing-anterior.
export default function HomePage() {
  return (
    <>
      <noscript><style>{'.lp .rv{opacity:1!important;transform:none!important}'}</style></noscript>
      <div className={`lp js ${landingFontClasses}`}>
        <HomeMarkup />
      </div>
      <HomeBehavior />
      <LandingTracker />
    </>
  )
}
