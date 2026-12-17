'use client'
// Plus Jakarta Sans: la tipografía del dashboard, la cuenta, el checkout y los módulos. La landing y las páginas legales
// no la usan (llevan Inter autoalojada), así que ahí no se pide y no bloquea su primer pintado.
import { usePathname } from 'next/navigation'

export default function PlatformFonts() {
  const pathname = usePathname() || ''
  if (pathname === '/' || pathname.startsWith('/legal')) return null
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&display=swap" precedence="default" />
    </>
  )
}
