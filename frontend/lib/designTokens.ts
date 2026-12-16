// TOKENS DE IDENTIDAD DE LA PLATAFORMA — fuente única de layout, color, radios y tipografía.
//
// Regla: toda pantalla de módulo (onboarding, dashboard, cuenta…) se arma con estos tokens y con los
// componentes comunes (`AppNavbar`, `components/onboarding/*`). No se hardcodean medidas ni colores y no se
// inventa otro armazón. Lo que es PARTICULAR de un módulo (preguntas, métricas, copy, acento) entra por props.
// Los valores salen del onboarding y el dashboard de Inteligencia Competitiva (la referencia de la plataforma).

export const LAYOUT = {
  breakpointMobile: 768,
  navHeight: 56,            // navbar de escritorio (dashboard y onboarding)
  navHeightMobile: 52,      // navbar del onboarding en móvil
  sidebarWidth: 268,        // barra lateral de pasos del wizard
  panelWidth: 280,          // panel BRIEFING AI del wizard
  mainPadding: '32px 36px',
  mainPaddingMobile: '20px 16px 160px',
  helpButtonBottom: 92,
  helpButtonBottomMobile: 144,
} as const

export const COLOR = {
  bg: '#0D0F1A',
  text: '#F0F2FF',
  textBody: '#C4C9E2',
  textSub: '#9CA3AF',
  textMuted: '#5A627A',
  textFaint: '#3D4458',
  ok: '#6EE7A4',
  warn: '#F2C063',
  bad: '#FF6B6B',
  surface: 'rgba(255,255,255,0.03)',
  surface2: 'rgba(255,255,255,0.04)',
  surface3: 'rgba(255,255,255,0.05)',
  borderNav: 'rgba(255,255,255,0.06)',
  borderCard: 'rgba(255,255,255,0.07)',
  borderField: 'rgba(255,255,255,0.1)',
  modalBg: '#1A1730',
} as const

export const RADIUS = { card: 16, panel: 14, tile: 12, field: 10, step: 8, pill: 20 } as const

export const FONT = {
  family: '"Plus Jakarta Sans", system-ui, sans-serif',
} as const

// Acento por módulo (el color distintivo dentro del contenido del módulo). Debe coincidir con
// backend/src/lib/modules.ts, que es la fuente de GET /api/modules.
export const MODULE_ACCENT = {
  COMPETITIVE_INTELLIGENCE: { accent: '#8B7BFF', accent2: '#5DD4D4' },
  CYBERSECURITY_RADAR: { accent: '#3B9EFF', accent2: '#5DD4D4' },
} as const
export type ModuleAccent = { accent: string; accent2: string }

// '#8B7BFF' + 0.15 -> 'rgba(139,123,255,0.15)'
export function alpha(hex: string, a: number): string {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

// Estilos de formulario del wizard, con el acento del módulo.
export function onboardingStyles(accent: string): Record<string, React.CSSProperties> {
  return {
    card:    { background: COLOR.surface, border: `1px solid ${COLOR.borderCard}`, borderRadius: RADIUS.card, padding: '22px 20px', marginBottom: 16 },
    label:   { fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', color: COLOR.textMuted, display: 'block', marginBottom: 6 },
    input:   { width: '100%', background: COLOR.surface2, border: `1px solid ${COLOR.borderField}`, borderRadius: RADIUS.field, padding: '10px 14px', color: COLOR.text, fontSize: 13, outline: 'none', boxSizing: 'border-box', scrollbarWidth: 'none' },
    section: { fontSize: 13, fontWeight: 700, color: COLOR.text, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10 },
    pill:    { fontSize: 11, fontWeight: 600, padding: '5px 12px', borderRadius: RADIUS.pill, border: `1px solid ${COLOR.borderField}`, background: COLOR.surface2, color: COLOR.textSub, cursor: 'pointer' },
    pillOn:  { fontSize: 11, fontWeight: 600, padding: '5px 12px', borderRadius: RADIUS.pill, border: `1px solid ${alpha(accent, 0.5)}`, background: alpha(accent, 0.15), color: accent, cursor: 'pointer' },
  }
}

// Paleta de las pantallas de dashboard (oscuro/claro). Es la `T` del dashboard de Inteligencia Competitiva.
export function dashboardPalette(isDark: boolean) {
  return isDark ? {
    bg: '#0D0F1A', bgCard: 'rgba(255,255,255,0.03)', bgCard2: 'rgba(255,255,255,0.05)',
    border: 'rgba(255,255,255,0.07)', border2: 'rgba(255,255,255,0.1)',
    text: '#F0F2FF', textMuted: '#5A627A', textSub: '#9CA3AF',
    navBg: '#0D0F1A', navBorder: 'rgba(255,255,255,0.06)', lbl: '#5A627A', barBg: 'rgba(255,255,255,0.06)',
    modalBg: '#1A1730', inputBg: 'rgba(255,255,255,0.04)',
  } : {
    bg: '#EEEDFE', bgCard: '#FFFFFF', bgCard2: '#F0EEFF',
    border: '#CECBF6', border2: '#AFA9EC',
    text: '#26215C', textMuted: '#7F77DD', textSub: '#534AB7',
    navBg: '#26215C', navBorder: '#3C3489', lbl: '#534AB7', barBg: '#EEEDFE',
    modalBg: '#FFFFFF', inputBg: '#F0EEFF',
  }
}

// --- Dashboards (general, Mis módulos, Radar) ---
// Capa compartida de components/dashboard/. Aditivo: no cambia nada de lo anterior.
export const DASH = {
  maxWidth: 1440,            // ancho máximo del contenido de los dashboards (decisión de producto)
  padding: '28px 28px 72px',
  paddingMobile: '20px 16px 96px', // 96 deja libre el botón flotante de soporte
  asideWidth: 340,           // columna de alertas críticas
  asideBreakpoint: 1024,     // por debajo, la columna lateral baja a una sola columna
  gap: 16,                   // separación entre tarjetas del mosaico
  sectionGap: 24,            // separación entre bloques
  cardPadding: 20,
  cardPaddingMobile: 16,
  tabHeight: 44,
  mosaicBreak1: 640,         // ancho del CONTENEDOR: por debajo, 1 columna
  mosaicBreak2: 960,         // ancho del CONTENEDOR: por encima se permiten 3 o 4 columnas
  stickyTop: 72,             // navHeight 56 + 16
} as const

export const BRAND = { accent: '#8B7BFF', accent2: '#5DD4D4', onAccent: '#0D0F1A' } as const

// Tono del módulo según el tema. El oscuro coincide con backend/src/lib/modules.ts; el claro sale de portal.css
// (mockup aprobado). Los de Salud Corporativa y Perfil Clave son provisionales, igual que en el backend.
export const MODULE_TONE = {
  COMPETITIVE_INTELLIGENCE: { dark: '#8B7BFF', light: '#534AB7', dark2: '#5DD4D4', light2: '#0B7F8C' },
  CYBERSECURITY_RADAR:      { dark: '#3B9EFF', light: '#1D74D8', dark2: '#5DD4D4', light2: '#0B7F8C' },
  CORPORATE_HEALTH:         { dark: '#6EE7A4', light: '#0F8A52', dark2: '#5DD4D4', light2: '#0B7F8C' },
  EXECUTIVE_PROFILE:        { dark: '#F5B14C', light: '#A56A00', dark2: '#F2C063', light2: '#A56A00' },
} as const
export type ModuleToneKey = keyof typeof MODULE_TONE
export function moduleTone(key: string, isDark: boolean): { accent: string; accent2: string; onAccent: string } {
  const t = MODULE_TONE[key as ModuleToneKey] ?? { dark: BRAND.accent, light: '#534AB7', dark2: BRAND.accent2, light2: '#0B7F8C' }
  return isDark ? { accent: t.dark, accent2: t.dark2, onAccent: '#0D0F1A' } : { accent: t.light, accent2: t.light2, onAccent: '#FFFFFF' }
}

// Colores de estado por tema (los claros salen de portal.css).
export function statusPalette(isDark: boolean) {
  return isDark ? { ok: COLOR.ok, warn: COLOR.warn, bad: COLOR.bad } : { ok: '#0F8A52', warn: '#A56A00', bad: '#CC3B3B' }
}

export const TYPE = {
  eyebrow:   { fontSize: 10, fontWeight: 800, letterSpacing: '0.12em' },          // MAYÚSCULAS
  h1:        { fontSize: 'clamp(22px, 3.4vw, 30px)', fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.12 },
  headline:  { fontSize: 24, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.15 }, // titular de ficha completa
  title:     { fontSize: 17, fontWeight: 800, letterSpacing: '-0.01em', lineHeight: 1.25 }, // tarjeta / ficha compacta
  stat:      { fontSize: 28, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1 },
  lead:      { fontSize: 14, lineHeight: 1.5 },
  body:      { fontSize: 13, lineHeight: 1.55 },
  meta:      { fontSize: 12, lineHeight: 1.5 },
  pill:      { fontSize: 11, fontWeight: 700 },
} as const

// Variables CSS de components/dashboard/dashboard.css. Se ponen en el elemento raíz `.od` de cada pantalla.
export function dashVars(isDark: boolean): Record<string, string> {
  const T = dashboardPalette(isDark)
  const S = statusPalette(isDark)
  return {
    '--od-bg': T.bg, '--od-card': T.bgCard, '--od-card2': T.bgCard2,
    '--od-line': T.border, '--od-line2': T.border2,
    '--od-text': T.text,
    '--od-sub': isDark ? '#A3A9BD' : '#534AB7',   // texto secundario (8.15:1 / 6.93:1)
    '--od-mute': isDark ? '#7A829C' : '#7F77DD',  // solo rótulos y metadatos (5.00:1 / 3.76:1)
    '--od-ok': S.ok, '--od-warn': S.warn, '--od-bad': S.bad,
    '--od-accent': isDark ? BRAND.accent : '#534AB7', '--od-accent2': isDark ? BRAND.accent2 : '#0B7F8C',
    '--od-on-accent': isDark ? BRAND.onAccent : '#FFFFFF',
    '--od-shadow': isDark ? 'none' : '0 1px 4px rgba(83,74,183,.08)',
    '--od-font': FONT.family,
    '--od-r-card': `${RADIUS.card}px`, '--od-r-tile': `${RADIUS.tile}px`, '--od-r-field': `${RADIUS.field}px`, '--od-r-pill': `${RADIUS.pill}px`,
    '--od-gap': `${DASH.gap}px`, '--od-section-gap': `${DASH.sectionGap}px`, '--od-aside': `${DASH.asideWidth}px`, '--od-max': `${DASH.maxWidth}px`,
    '--od-pad': DASH.padding, '--od-pad-m': DASH.paddingMobile,
    '--od-card-pad': `${DASH.cardPadding}px`, '--od-card-pad-m': `${DASH.cardPaddingMobile}px`,
    '--od-tab-h': `${DASH.tabHeight}px`, '--od-sticky': `${DASH.stickyTop}px`,
  }
}
