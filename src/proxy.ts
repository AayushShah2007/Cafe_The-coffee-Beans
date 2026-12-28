import {NextResponse, type NextRequest} from 'next/server';
import {createServerClient} from '@supabase/ssr';

const PROTECTED_PREFIXES = ['/owner', '/manager', '/cashier', '/waiter', '/kitchen'];

/**
 * Refreshes the Supabase session cookies on every staff request and blocks
 * unauthenticated access to staff routes at the edge. Role-level authorisation
 * is enforced again on the server page and in Postgres RLS.
 */
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
  if (!url || !anonKey || !/^https?:\/\//.test(url) || url.includes('your-project')) {
    return NextResponse.next();
  }

  let response = NextResponse.next({request});
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({name, value}) => request.cookies.set(name, value));
        response = NextResponse.next({request});
        cookiesToSet.forEach(({name, value, options}) => response.cookies.set(name, value, options));
      },
    },
  });

  let user = null;
  try {
    const {data} = await supabase.auth.getUser();
    user = data.user;
  } catch (err) {
    console.error('[proxy] auth refresh failed', err);
  }

  const {pathname} = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

  if (isProtected && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/staff/login';
    loginUrl.search = '';
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|images/|logo-mark.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|mp4|webm)$).*)'],
};
