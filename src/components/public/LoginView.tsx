'use client';

import {useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {ArrowLeft, LogIn, Mail, UserPlus} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {TextInput} from '@astryxdesign/core/TextInput';
import {createClient, isSupabaseConfigured} from '@/lib/supabase/client';

type Mode = 'login' | 'signup';

function GoogleIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.81z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.88-3.01c-1.08.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.95H1.27v3.11A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.28V6.61H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.39l4-3.11z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.61l4 3.11C6.22 6.88 8.87 4.77 12 4.77z"
      />
    </svg>
  );
}

export function LoginView({next, initialMode}: {next: string; initialMode: Mode}) {
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const nextLabel = next === '/checkout' ? 'checkout' : 'the café';

  function switchMode(nextMode: Mode) {
    setMode(nextMode);
    setError(null);
    setNotice(null);
  }

  async function handleLogin(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    setNotice(null);
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    const supabase = createClient();
    if (!supabase) {
      setError('Accounts are not connected yet. Please try again later.');
      return;
    }
    setBusy(true);
    const {error: signInError} = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (signInError) {
      setBusy(false);
      const msg = signInError.message.toLowerCase();
      if (msg.includes('email not confirmed')) {
        setError('Confirm your email first. Open the link we sent you, then log in.');
      } else if (msg.includes('invalid login credentials')) {
        setError('Incorrect email or password.');
      } else {
        setError('Could not log you in. Check your details and try again.');
      }
      return;
    }
    router.replace(next);
    router.refresh();
  }

  async function handleSignup(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    setNotice(null);
    if (fullName.trim().length < 2) {
      setError('Enter your full name.');
      return;
    }
    if (phone.trim() && !/^[+]?[0-9][0-9 -]{7,18}$/.test(phone.trim())) {
      setError('Enter a valid phone number, or leave it blank.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Use at least 8 characters for your password.');
      return;
    }
    const supabase = createClient();
    if (!supabase) {
      setError('Accounts are not connected yet. Please try again later.');
      return;
    }
    setBusy(true);
    const {data, error: signUpError} = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          phone: phone.trim() || undefined,
        },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (signUpError) {
      setBusy(false);
      const msg = signUpError.message.toLowerCase();
      const code = (signUpError as {code?: string}).code ?? '';
      if (msg.includes('already registered') || code === 'user_already_exists') {
        setError('This email already has an account. Log in instead.');
      } else if (code === 'email_address_invalid' || msg.includes('invalid email')) {
        setError('Use a real email address (for example, a Gmail or Outlook address).');
      } else if (code === 'weak_password' || msg.includes('password')) {
        setError('Use a stronger password with at least 8 characters.');
      } else if (code === 'over_email_send_rate_limit' || msg.includes('rate limit')) {
        setError('Too many sign-up emails were sent. Wait a few minutes and try again, or use Google sign-in.');
      } else {
        setError('Could not create your account. Check your details and try again.');
      }
      return;
    }
    if (!data.session) {
      setBusy(false);
      setNotice('Account created. Check your email for the confirmation link, then log in here.');
      return;
    }
    router.replace(next);
    router.refresh();
  }

  async function handleGoogle() {
    setError(null);
    setNotice(null);
    const supabase = createClient();
    if (!supabase) {
      setError('Accounts are not connected yet. Please try again later.');
      return;
    }
    setBusy(true);
    const {error: oauthError} = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (oauthError) {
      setBusy(false);
      setError(
        'Google sign-in is not available right now. Use email and password, or ask the café to switch Google sign-in on.',
      );
    }
  }

  return (
    <div className="auth-page">
      <div className="form-panel auth-card">
        <Link href="/menu" className="login-back" style={{position: 'static', marginBottom: 14}}>
          <ArrowLeft size={15} /> Continue shopping
        </Link>
        <span className="eyebrow">Customer account</span>
        <h1 className="auth-title">{mode === 'login' ? 'Welcome back.' : 'Create your account.'}</h1>
        <p className="auth-sub">
          {mode === 'login'
            ? `Log in to place your order and get updates about it.`
            : `Sign up with email or Google to order online from The Coffee Bean.`}
        </p>

        {!configured ? (
          <div className="login-warning" role="alert">
            <strong>Accounts are not connected yet.</strong> Add the Supabase keys to the site settings.
          </div>
        ) : null}

        <div className="auth-tabs" role="tablist" aria-label="Log in or sign up">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`auth-tab ${mode === 'login' ? 'is-active' : ''}`}
            onClick={() => switchMode('login')}
          >
            Log in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            className={`auth-tab ${mode === 'signup' ? 'is-active' : ''}`}
            onClick={() => switchMode('signup')}
          >
            Sign up
          </button>
        </div>

        {error ? (
          <p className="form-error" role="alert" style={{marginBottom: 14}}>
            {error}
          </p>
        ) : null}
        {notice ? (
          <p className="form-success" role="status" style={{marginBottom: 14}}>
            {notice}
          </p>
        ) : null}

        <Button
          label="Continue with Google"
          variant="secondary"
          size="lg"
          width="100%"
          icon={<GoogleIcon />}
          isDisabled={busy || !configured}
          onClick={handleGoogle}
        />

        <div className="auth-divider">
          <span>or use email</span>
        </div>

        <form onSubmit={mode === 'login' ? handleLogin : handleSignup} noValidate>
          <div style={{display: 'grid', gap: 14}}>
            {mode === 'signup' ? (
              <>
                <TextInput
                  label="Full name"
                  value={fullName}
                  onChange={setFullName}
                  isRequired
                  placeholder="Your name"
                  autoComplete="name"
                  width="100%"
                />
                <TextInput
                  label="Phone number"
                  type="tel"
                  value={phone}
                  onChange={setPhone}
                  isOptional
                  placeholder="+91 98XXX XXXXX"
                  autoComplete="tel"
                  width="100%"
                />
              </>
            ) : null}
            <TextInput
              label="Email"
              type="email"
              value={email}
              onChange={setEmail}
              isRequired
              placeholder="you@example.com"
              autoComplete="email"
              width="100%"
            />
            <TextInput
              label="Password"
              type="password"
              value={password}
              onChange={setPassword}
              isRequired
              placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              width="100%"
            />
          </div>

          <div style={{marginTop: 20}}>
            <Button
              label={
                busy
                  ? mode === 'login'
                    ? 'Logging in…'
                    : 'Creating account…'
                  : mode === 'login'
                    ? `Log in to continue to ${nextLabel}`
                    : 'Create account'
              }
              type="submit"
              variant="primary"
              size="lg"
              width="100%"
              icon={mode === 'login' ? <LogIn size={17} /> : <UserPlus size={17} />}
              isDisabled={busy || !configured}
              className="big-action"
            />
          </div>
        </form>

        <p className="form-note" style={{marginTop: 16, marginBottom: 0}}>
          {mode === 'login' ? (
            <>
              New here?{' '}
              <button type="button" className="auth-link" onClick={() => switchMode('signup')}>
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button type="button" className="auth-link" onClick={() => switchMode('login')}>
                Log in
              </button>
            </>
          )}
        </p>

        <div className="login-help">
          <Mail size={15} />
          <p>
            Your name, email and phone are saved with your account so the café can prepare and hand over your order.
            Staff accounts are separate and cannot be created here.
          </p>
        </div>
      </div>
    </div>
  );
}
