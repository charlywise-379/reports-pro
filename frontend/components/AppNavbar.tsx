'use client'
import { useEffect, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useIsMobile } from '@/lib/useTheme'
import type { TutorialStep } from '@/lib/tutorials'
import TutorialModal, { hasSeenTutorial } from './TutorialModal'

// Navbar común de la plataforma. Es el del dashboard de Inteligencia Competitiva (mismos elementos, orden,
// medidas y colores), parametrizado por el subtítulo del módulo y su tutorial. Todos los módulos lo usan.
export default function AppNavbar({ subtitle, isDark, onToggleTheme, tutorial, onHelp, modulesLink = false }: {
  subtitle: string
  isDark: boolean
  onToggleTheme: () => void
  tutorial?: { steps: TutorialStep[]; storageKey: string; autoOpen?: boolean }
  /** Alternativa a `tutorial` para páginas que ya controlan su propio modal (p. ej. el dashboard de IC). */
  onHelp?: () => void
  /** Muestra el enlace "Mis módulos" (solo cuando exista esa pantalla, es decir, con más de un módulo). */
  modulesLink?: boolean
}) {
  const router = useRouter()
  const isMobile = useIsMobile()
  const [email, setEmail] = useState('')
  const [manualOpen, setManualOpen] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  // Primera visita: el tutorial se abre solo, una vez (localStorage vía TutorialModal).
  const seen = useSyncExternalStore(() => () => {}, () => (tutorial ? hasSeenTutorial(tutorial.storageKey) : true), () => true)
  const showTutorial = manualOpen || (!!tutorial?.autoOpen && !seen && !dismissed)

  useEffect(() => {
    createClient().auth.getSession().then(({ data: { session } }) => setEmail(session?.user.email ?? ''))
  }, [])

  const muted = isDark ? '#5A627A' : '#AFA9EC'
  const link = { fontSize: 11, color: muted, fontWeight: 600, textDecoration: 'none', marginTop: isMobile ? 4 : 0 } as const

  async function logout() {
    await createClient().auth.signOut()
    router.push('/login')
  }

  return (
    <>
      <nav style={{ borderBottom: `1px solid ${isDark ? 'rgba(255,255,255,0.06)' : '#3C3489'}`, background: isDark ? '#0D0F1A' : '#26215C', position: 'sticky', top: 0, zIndex: 50, padding: isMobile ? '10px 16px' : '0 28px', height: isMobile ? 'auto' : 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: isMobile ? 'wrap' : 'nowrap', gap: isMobile ? 8 : 0, fontFamily: '"Plus Jakarta Sans",system-ui,sans-serif' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {/* El navbar es oscuro en ambos temas (navy en claro): siempre el logo para fondo oscuro. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-full.png" alt="Omni Reports" style={{ height: isMobile ? 28 : 34, width: 'auto' }} />
          <div style={{ fontSize: 10, color: muted }}>{subtitle}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', alignItems: isMobile ? 'flex-end' : 'center', gap: isMobile ? 4 : 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(110,231,164,0.1)', border: '1px solid rgba(110,231,164,0.2)', borderRadius: 20, padding: '4px 10px' }}>
            <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#6EE7A4', flexShrink: 0 }} />
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', color: '#6EE7A4' }}>SISTEMA ACTIVO</span>
          </div>
          {!isMobile && <span style={{ fontSize: 12, color: muted }}>{email}</span>}
          <button onClick={onToggleTheme} style={{ fontSize: 18, background: 'none', border: 'none', cursor: 'pointer', padding: '4px 6px', borderRadius: 8, lineHeight: 1, opacity: isDark ? 1 : 0.9 }} title={isDark ? 'Modo claro' : 'Modo oscuro'}>
            {isDark ? '☀️' : '🌙'}
          </button>
          {(tutorial || onHelp) && (
            <button onClick={() => (onHelp ? onHelp() : setManualOpen(true))} style={{ fontSize: 11, color: muted, background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600, marginTop: isMobile ? 4 : 0, padding: 0 }}>¿Cómo funciona?</button>
          )}
          {modulesLink && <Link href="/modulos" style={link}>Mis módulos</Link>}
          <Link href="/cuenta" style={link}>Mi cuenta</Link>
          <button onClick={logout} style={{ fontSize: 11, color: muted, background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600, marginTop: isMobile ? 4 : 0 }}>Salir →</button>
        </div>
      </nav>
      {showTutorial && tutorial && (
        <TutorialModal steps={tutorial.steps} storageKey={tutorial.storageKey} onClose={() => { setManualOpen(false); setDismissed(true) }} />
      )}
    </>
  )
}
