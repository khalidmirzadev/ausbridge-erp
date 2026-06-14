import { NextRequest, NextResponse } from 'next/server'

// Routes requiring authentication
const protectedRoutes = ['/dashboard']
// Auth pages (redirect to dashboard if already logged in)
const authRoutes = ['/login']

export default async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname
  const isProtectedRoute = protectedRoutes.some((route) => path === route || path.startsWith(route + '/'))
  const isAuthRoute = authRoutes.some((route) => path === route || path.startsWith(route + '/'))

  // Retrieve the auth token cookie
  const token = req.cookies.get('ausbridge-token')?.value

  // Root redirect routing
  if (path === '/') {
    if (token) {
      return NextResponse.redirect(new URL('/dashboard', req.url))
    } else {
      return NextResponse.redirect(new URL('/login', req.url))
    }
  }

  // Redirect to /login if unauthenticated and trying to access a protected route
  if (isProtectedRoute && !token) {
    return NextResponse.redirect(new URL('/login', req.url))
  }

  // Redirect to /dashboard if authenticated and trying to access the login page
  if (isAuthRoute && token) {
    return NextResponse.redirect(new URL('/dashboard', req.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, sitemap.xml, robots.txt, and assets
     */
    '/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.svg$|.*\\.png$).*)',
  ],
}
