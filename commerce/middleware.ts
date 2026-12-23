import { NextResponse, type NextRequest } from 'next/server';

/** Filtro rápido: sin cookie de sesión no se accede al panel. La sesión se valida de verdad en el servidor. */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const open = pathname.startsWith('/login') || pathname.startsWith('/api/') || pathname.startsWith('/_next') || pathname === '/favicon.ico' || pathname === '/icon.svg';
  if (open || req.cookies.has('ac_session')) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.search = '';
  return NextResponse.redirect(url);
}

export const config = { matcher: ['/((?!_next/static|_next/image).*)'] };
