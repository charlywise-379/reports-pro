// Tipografías de la landing y las páginas legales, autoalojadas con next/font (sin pedir hojas de estilo a Google Fonts,
// que bloqueaban el primer pintado). Exponen --font-inter e --font-inter-tight en el contenedor .lp.
import { Inter, Inter_Tight } from 'next/font/google'

const inter = Inter({ subsets: ['latin'], weight: ['400', '500', '600'], display: 'swap', variable: '--font-inter' })
const interTight = Inter_Tight({ subsets: ['latin'], weight: ['500', '600', '700'], display: 'swap', variable: '--font-inter-tight' })

export const landingFontClasses = `${inter.variable} ${interTight.variable}`
