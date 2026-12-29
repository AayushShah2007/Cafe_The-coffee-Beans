import {NextResponse, type NextRequest} from 'next/server';
import {createServerClient} from '@supabase/ssr';

type CookieToSet = {name: string; value: string; options?: Parameters<NextResponse['cookies']['set']>[2]};

function safeNext(value: string | null) {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/checkout';
  return value;
}

/**
 * Customer auth callback. Handles the PKCE code from email links and Google
 * sign-in, sets the session cookies and sends the customer back to checkout.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type');
  const next = safeNext(url.searchParams.get('next'));

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
  if (!supabaseUrl || !anonKey) {
    return NextResponse.redirect(new URL('/login?error=not_configured', url.origin));
  }

  let cookiesToSet: CookieToSet[] = [];
  const supabase = createServerClient(supabaseUrl, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(list) {
        cookiesToSet = list;
      },
    },
  });

  let ok = false;
  try {
    if (code) {
      const {error} = await supabase.auth.exchangeCodeForSession(code);
      ok = !error;
      if (error) console.error('Auth code exchange failed', error.message);
    } else if (tokenHash && type) {
      const {error} = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: type as Parameters<typeof supabase.auth.verifyOtp>[0]['type'],
      });
      ok = !error;
      if (error) console.error('Auth OTP verify failed', error.message);
    }
  } catch (err) {
    console.error('Auth callback failed', err);
  }

  const destination = ok ? next : '/login?error=auth_failed';
  const response = NextResponse.redirect(new URL(destination, url.origin));
  cookiesToSet.forEach(({name, value, options}) => response.cookies.set(name, value, options));
  return response;
}
