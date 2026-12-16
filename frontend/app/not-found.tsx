'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useTheme } from '@/lib/useTheme'
import { alpha, COLOR, dashboardPalette, FONT, MODULE_ACCENT, RADIUS } from '@/lib/designTokens'

// 404 única para toda la plataforma (landing y portal): misma identidad, tema oscuro por defecto y un camino claro de vuelta.
export default function NotFound() {
  const { isDark } = useTheme()
  const T = dashboardPalette(isDark)
  const { accent, accent2 } = MODULE_ACCENT.COMPETITIVE_INTELLIGENCE
  const [signedIn, setSignedIn] = useState<boolean | null>(null)

  useEffect(() => {
    createClient().auth.getSession().then(({ data: { session } }) => setSignedIn(!!session)).catch(() => setSignedIn(false))
  }, [])

  const btn = (primary: boolean): React.CSSProperties => ({
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '12px 24px', borderRadius: RADIUS.pill, fontSize: 14, fontWeight: 800, textDecoration: 'none',
    border: primary ? 'none' : `1px solid ${T.border2}`, background: primary ? `linear-gradient(135deg, ${accent}, ${accent2})` : 'transparent', color: primary ? COLOR.bg : T.textSub,
  })

  return (
    <main style={{ minHeight: '100vh', background: T.bg, color: T.text, fontFamily: FONT.family, display: 'flex', flexDirection: 'column' }}>
      <header style={{ height: 56, padding: '0 28px', display: 'flex', alignItems: 'center', background: T.navBg, borderBottom: `1px solid ${T.navBorder}` }}>
        <Link href="/" aria-label="Omni Reports, ir al inicio">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-full.png" alt="Omni Reports" style={{ height: 34, width: 'auto', display: 'block' }} />
        </Link>
      </header>
      <section style={{ flex: 1, display: 'grid', placeItems: 'center', padding: '48px 20px' }}>
        <div style={{ textAlign: 'center', maxWidth: 520 }}>
          <div aria-hidden="true" style={{ fontSize: 'clamp(88px, 22vw, 150px)', fontWeight: 900, letterSpacing: '-0.05em', lineHeight: 1, background: `linear-gradient(135deg, ${accent}, ${accent2})`, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>404</div>
          <h1 style={{ fontSize: 'clamp(24px, 5vw, 32px)', fontWeight: 900, letterSpacing: '-0.02em', margin: '12px 0 10px', color: isDark ? T.text : '#26215C' }}>Esta página no existe</h1>
          <p style={{ fontSize: 15, lineHeight: 1.6, color: T.textSub, marginBottom: 28 }}>
            Puede que el enlace esté mal escrito o que la página ya no esté disponible. Te llevamos de vuelta a un lugar conocido.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link href="/" style={btn(true)}>Ir al inicio</Link>
            {signedIn === true && <Link href="/dashboard" style={btn(false)}>Ir a mi dashboard</Link>}
            {signedIn === false && <Link href="/login" style={btn(false)}>Iniciar sesión</Link>}
          </div>
          <p style={{ marginTop: 28, fontSize: 12, color: T.textMuted, background: alpha(accent, 0.06), display: 'inline-block', padding: '6px 14px', borderRadius: RADIUS.pill }}>
            ¿Necesitas ayuda? Escríbenos desde el formulario de contacto del inicio.
          </p>
        </div>
      </section>
    </main>
  )
}
