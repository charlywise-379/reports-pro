'use client'
import { useSyncExternalStore } from 'react'

// Tema de la plataforma: misma clave de localStorage ('theme') y mismo valor por defecto (oscuro) que el
// dashboard de Inteligencia Competitiva, para que un usuario vea el mismo tema en todos los módulos.
const themeListeners = new Set<() => void>()
function subscribeTheme(cb: () => void) {
  themeListeners.add(cb)
  window.addEventListener('storage', cb)
  return () => { themeListeners.delete(cb); window.removeEventListener('storage', cb) }
}
function readIsDark(): boolean {
  try {
    const saved = localStorage.getItem('theme')
    return saved ? saved === 'dark' : true
  } catch { return true }
}

export function useTheme() {
  const isDark = useSyncExternalStore(subscribeTheme, readIsDark, () => true)
  const toggleTheme = () => {
    try { localStorage.setItem('theme', isDark ? 'light' : 'dark') } catch { /* no crítico */ }
    themeListeners.forEach(l => l())
  }
  return { isDark, toggleTheme }
}

function subscribeResize(cb: () => void) {
  window.addEventListener('resize', cb)
  return () => window.removeEventListener('resize', cb)
}
export function useIsMobile() {
  return useSyncExternalStore(subscribeResize, () => window.innerWidth < 768, () => false)
}
