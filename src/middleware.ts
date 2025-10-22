import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function middleware(req: NextRequest) {
  const res = NextResponse.next();
  
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return req.cookies.get(name)?.value;
        },
        set(name: string, value: string, options: any) {
          res.cookies.set(name, value, options);
        },
        remove(name: string, options: any) {
          res.cookies.set(name, '', options);
        },
      },
    }
  );

  // Verificar si el usuario está autenticado
  const {
    data: { session },
  } = await supabase.auth.getSession();

  // Obtener la ruta actual
  const path = req.nextUrl.pathname;

  // Si no hay sesión y la ruta requiere autenticación, redirigir a login
  if (!session) {
    if (path.startsWith('/admin') || path.startsWith('/delegado')) {
      const redirectUrl = new URL('/login', req.url);
      redirectUrl.searchParams.set('redirectTo', path);
      return NextResponse.redirect(redirectUrl);
    }
    return res;
  }

  // Si hay sesión, verificar el rol del usuario para rutas protegidas
  if (session) {
    // Obtener el perfil del usuario para verificar su rol
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', session.user.id)
      .single();

    // Verificar acceso a rutas de administrador
    if (path.startsWith('/admin') && profile?.role !== 'ADMIN') {
      return NextResponse.redirect(new URL('/', req.url));
    }

    // Verificar acceso a rutas de delegado
    if (path.startsWith('/delegado') && profile?.role !== 'DELEGADO' && profile?.role !== 'ADMIN') {
      return NextResponse.redirect(new URL('/', req.url));
    }
  }

  return res;
}

// Configurar las rutas que deben ser procesadas por el middleware
export const config = {
  matcher: [
    '/admin/:path*',
    '/delegado/:path*',
    '/login',
    '/registro',
  ],
};