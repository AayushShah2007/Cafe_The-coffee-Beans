'use client';

import {useState} from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {ArrowLeft, LockKeyhole, LogIn, ShieldCheck} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {TextInput} from '@astryxdesign/core/TextInput';
import {loginAction} from '@/app/actions/auth';
import {VERIFIED_BUSINESS} from '@/lib/constants';

export function LoginForm({configured}: {configured: boolean}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter your work email and password.');
      return;
    }
    setBusy(true);
    try {
      const result = await loginAction({email: email.trim(), password});
      if (result && !result.ok) {
        setError(result.error ?? 'Could not sign you in.');
        setBusy(false);
      }
    } catch (err) {
      // Next.js redirect() throws a control-flow error after a successful sign-in.
      const digest = (err as {digest?: string})?.digest;
      if (typeof digest === 'string' && digest.startsWith('NEXT_REDIRECT')) return;
      console.error('Login failed', err);
      setError('Could not reach the authentication service. Try again.');
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <section className="login-visual" aria-hidden="true">
        <Image src="/images/hero-interior.jpg" alt="" fill priority sizes="(max-width: 900px) 100vw, 52vw" style={{objectFit: 'cover'}} />
        <div className="login-visual-overlay" />
        <div className="login-visual-content">
          <div className="login-brand">
            <Image src="/logo-mark.svg" alt="" width={42} height={42} />
            <div>
              <strong>THE COFFEE BEAN</strong>
              <span>Borivali West · Mumbai</span>
            </div>
          </div>
          <div>
            <span className="login-kicker">Staff workspace</span>
            <p className="login-quote">One café. One live system. Every role in sync.</p>
            <p className="login-sub">
              Orders move from table to kitchen to cashier in real time. Owner, manager, cashier, waiter and kitchen each get the tools for their shift — and nothing more.
            </p>
          </div>
          <div className="login-visual-foot">
            <span><ShieldCheck size={14} /> Role-based access with Postgres RLS</span>
            <span>{VERIFIED_BUSINESS.shortAddress}</span>
          </div>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-card">
          <Link href="/" className="login-back">
            <ArrowLeft size={15} /> Back to the website
          </Link>

          <div className="login-mobile-brand">
            <Image src="/logo-mark.svg" alt="" width={34} height={34} />
            <span>THE COFFEE BEAN · Staff</span>
          </div>

          <span className="eyebrow">Employee sign in</span>
          <h1>Welcome back.</h1>
          <p className="login-intro">
            Sign in with the work email and password created by the owner. There is no public staff registration, and you cannot choose your own role.
          </p>

          {!configured ? (
            <div className="login-warning" role="alert">
              <strong>Supabase is not connected yet.</strong>
              Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to <code>.env.local</code>, apply the migrations, then provision the owner with <code>npm run create-owner</code>.
            </div>
          ) : null}

          {error ? (
            <div className="login-error" role="alert">
              {error}
            </div>
          ) : null}

          <form onSubmit={submit} noValidate>
            <div style={{display: 'grid', gap: 14}}>
              <TextInput
                label="Work email"
                type="email"
                value={email}
                onChange={setEmail}
                placeholder="you@thecoffeebean.in"
                autoComplete="username"
                isRequired
                width="100%"
              />
              <TextInput
                label="Password"
                type="password"
                value={password}
                onChange={setPassword}
                placeholder="Your password"
                autoComplete="current-password"
                isRequired
                width="100%"
              />
            </div>
            <div style={{marginTop: 20}}>
              <Button
                label={busy ? 'Signing in…' : 'Sign in to workspace'}
                type="submit"
                variant="primary"
                size="lg"
                width="100%"
                icon={<LogIn size={17} />}
                isDisabled={busy || !configured}
                className="big-action"
              />
            </div>
          </form>

          <div className="login-help">
            <LockKeyhole size={15} />
            <p>
              Forgot your password or locked out? Ask the owner to reset it in Supabase Auth or create a new account from the Staff module.
            </p>
          </div>

          <p className="login-foot">
            {VERIFIED_BUSINESS.name} · {VERIFIED_BUSINESS.address}
            <br />
            Open daily {VERIFIED_BUSINESS.hours}
          </p>
        </div>
      </section>
    </div>
  );
}
