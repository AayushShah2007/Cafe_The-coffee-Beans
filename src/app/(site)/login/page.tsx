import type {Metadata} from 'next';
import Link from 'next/link';
import {LoginView} from '@/components/public/LoginView';

export const metadata: Metadata = {
  title: 'Log in or sign up | The Coffee Bean',
  description: 'Log in or create an account to order online from The Coffee Bean, Borivali West.',
  alternates: {canonical: '/login'},
  robots: {index: false, follow: false},
};

function safeNext(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/checkout';
  return raw;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{next?: string | string[]; mode?: string | string[]; error?: string | string[]}>;
}) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const modeRaw = Array.isArray(params.mode) ? params.mode[0] : params.mode;
  const initialMode = modeRaw === 'signup' ? 'signup' : 'login';
  const errorRaw = Array.isArray(params.error) ? params.error[0] : params.error;

  return (
    <>
      <section className="page-hero">
        <div className="shell">
          <div className="breadcrumb">
            <Link href="/">Home</Link> / <Link href="/menu">Menu</Link> / Account
          </div>
          <span className="eyebrow" style={{marginTop: 22, color: 'var(--cb-orange)'}}>
            Order online
          </span>
          <h1 className="display display-lg">
            Your account<span style={{color: 'var(--cb-orange)'}}>.</span>
          </h1>
          <p className="lead">
            Log in or sign up to place an order. Use email and password, or continue with Google.
          </p>
        </div>
      </section>

      <section className="section" style={{paddingTop: 48}} aria-labelledby="login-heading">
        <div className="shell">
          <h2 id="login-heading" className="sr-only">
            Log in or sign up
          </h2>
          {errorRaw === 'auth_failed' ? (
            <p className="form-error" role="alert" style={{maxWidth: 560, margin: '0 auto 16px'}}>
              We could not finish signing you in. Please try again.
            </p>
          ) : null}
          {errorRaw === 'not_configured' ? (
            <p className="form-error" role="alert" style={{maxWidth: 560, margin: '0 auto 16px'}}>
              Accounts are not connected yet. Please try again later.
            </p>
          ) : null}
          <LoginView next={next} initialMode={initialMode} />
        </div>
      </section>
    </>
  );
}
