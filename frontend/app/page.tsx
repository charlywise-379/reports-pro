import type { Metadata } from 'next'
import LandingTracker from './LandingTracker'
import HomeMarkup from './_landing/HomeMarkup'
import HomeBehavior from './_landing/HomeBehavior'
import './_landing/home.css'

export const metadata: Metadata = {
  title: 'Omni Reports · Inteligencia con IA para tu empresa',
  description: 'Plataforma de módulos de inteligencia con IA para empresas en México y LATAM. Inteligencia Competitiva disponible hoy; Radar de Ciberseguridad, Salud Corporativa y Perfil Clave, próximamente.',
}

// HOME: landing nueva (opción A del Artifact de landings). La landing anterior vive en /landing-anterior.
export default function HomePage() {
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@500;600;700&family=Inter:wght@400;500;600&display=swap" precedence="default" />
      <noscript><style>{'.lp .rv{opacity:1!important;transform:none!important}'}</style></noscript>
      <div className="lp js">
        <HomeMarkup />
      </div>
      <HomeBehavior />
      <LandingTracker />
    </>
  )
}
