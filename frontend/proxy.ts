import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// Rutas del portal que exigen sesión. Todo lo demás es público o no existe (y muestra la 404 propia): la landing, /login,
// /register, /legal/* y las páginas inexistentes no deben mandar al visitante a iniciar sesión.
// Al crear una ruta autenticada nueva, agrégala aquí (además, cada pantalla del portal revisa la sesión por su cuenta).
const PROTECTED_PREFIXES = ['/dashboard', '/modulos', '/onboarding', '/cuenta', '/checkout', '/upgrade']
const isProtectedPath = (pathname: string) => PROTECTED_PREFIXES.some(p => pathname === p || pathname.startsWith(p + '/'))

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname

  if (pathname.startsWith('/operations')) {
    if (pathname === '/operations/login') {
      return NextResponse.next({ request })
    }
    const adminSession = request.cookies.get('admin_session')
    if (!adminSession) {
      return NextResponse.redirect(new URL('/operations/login', request.url))
    }
    return NextResponse.next({ request })
  }

  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  if (!user && isProtectedPath(pathname)) {
    const loginUrl = new URL('/login', request.url)
    return NextResponse.redirect(loginUrl)
  }

  return response
}

export const config = {
  matcher: [
    // La landing (/), las páginas legales y la landing anterior son públicas y no necesitan sesión: el proxy no corre en ellas,
    // así la CDN las sirve directo (menos TTFB) sin pasar por Supabase. El ".+" final deja fuera la raíz exacta.
    '/((?!_next/static|_next/image|favicon.ico|ingest|legal|landing-anterior|.*\\.(?:svg|png|jpg|jpeg|gif|webp|otf|ttf|woff|woff2)$).+)',
  ],
}
