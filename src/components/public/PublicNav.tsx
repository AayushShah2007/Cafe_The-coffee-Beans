'use client';

import {useEffect, useState} from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {usePathname, useRouter} from 'next/navigation';
import {LogIn, LogOut, Menu, ShoppingBag, UserRound, X} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {useCart} from './CartProvider';
import {useCustomer} from './CustomerAuthProvider';

const links = [
  {href: '/', label: 'Home'},
  {href: '/about', label: 'About'},
  {href: '/menu', label: 'Menu'},
  {href: '/gallery', label: 'Gallery'},
  {href: '/contact', label: 'Contact'},
];

export function PublicNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const {count, openCart} = useCart();
  const {user, signOut} = useCustomer();
  const nextPath = pathname === '/checkout' ? '/checkout' : pathname || '/';

  async function handleSignOut() {
    await signOut();
    setAccountOpen(false);
    setIsOpen(false);
    router.refresh();
  }

  // Close the mobile menu on Escape.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  return (
    <header className="site-nav" role="banner">
      <div className="shell site-nav-inner">
        <Link href="/" className="brand-lockup" aria-label="The Coffee Bean — home" onClick={() => setIsOpen(false)}>
          <Image src="/logo-mark.svg" alt="" width={38} height={38} priority />
          <span className="brand-text">
            <span className="brand-name">THE COFFEE BEAN</span>
            <span className="brand-sub">Borivali West · Mumbai</span>
          </span>
        </Link>

        <nav className="nav-links" aria-label="Primary navigation">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`nav-link ${pathname === link.href ? 'is-active' : ''}`}
              aria-current={pathname === link.href ? 'page' : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="nav-actions">
          {user ? (
            <button
              type="button"
              className="nav-account"
              aria-label={`Account for ${user.name}`}
              onClick={() => {
                setIsOpen(false);
                setAccountOpen(true);
              }}
            >
              <span className="nav-account-initial" aria-hidden="true">
                {user.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="nav-account-label">{user.name.split(' ')[0]}</span>
            </button>
          ) : (
            <Link
              href={`/login?next=${encodeURIComponent(nextPath)}`}
              className="nav-login"
              aria-label="Log in or sign up"
              onClick={() => setIsOpen(false)}
            >
              <LogIn size={16} />
              <span className="nav-login-label">Log in</span>
            </Link>
          )}
          <button
            type="button"
            className="nav-cart"
            aria-label={count > 0 ? `Open cart, ${count} ${count === 1 ? 'item' : 'items'}` : 'Open cart, empty'}
            onClick={() => {
              setIsOpen(false);
              openCart();
            }}
          >
            <ShoppingBag size={17} />
            <span className="nav-cart-label">Cart</span>
            {count > 0 ? <span className="nav-cart-count">{count}</span> : null}
          </button>
          <span className="nav-desktop-cta">
            <Button
              label="Visit Us"
              href="/reserve"
                            variant="primary"
              size="sm"
              className="cb-btn cb-btn-sm"
            />
          </span>
          <button
            type="button"
            className="nav-mobile-toggle"
            aria-label={isOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isOpen}
            aria-controls="mobile-navigation"
            onClick={() => setIsOpen((v) => !v)}
          >
            {isOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {isOpen ? (
        <nav id="mobile-navigation" className="nav-mobile-panel" aria-label="Mobile navigation">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setIsOpen(false)}
              aria-current={pathname === link.href ? 'page' : undefined}
            >
              {link.label}
              <span aria-hidden="true">↗</span>
            </Link>
          ))}
          <div className="nav-mobile-account">
            {user ? (
              <button type="button" className="nav-mobile-account-btn" onClick={handleSignOut}>
                <span>
                  Signed in as <strong>{user.name}</strong>
                </span>
                <span className="inline-flex items-center gap-2">
                  <LogOut size={15} /> Sign out
                </span>
              </button>
            ) : (
              <Link href={`/login?next=${encodeURIComponent(nextPath)}`} onClick={() => setIsOpen(false)}>
                <span className="inline-flex items-center gap-2">
                  <LogIn size={16} /> Log in or sign up
                </span>
                <span aria-hidden="true">↗</span>
              </Link>
            )}
          </div>
          <div className="nav-mobile-cta">
            <Button
              label="Visit Us · Reserve a table"
              href="/reserve"
              variant="primary"
              width="100%"
              className="cb-btn"
              onClick={() => setIsOpen(false)}
            />
          </div>
        </nav>
      ) : null}

      {accountOpen && user ? (
        <Dialog
          isOpen
          onOpenChange={(open) => {
            if (!open) setAccountOpen(false);
          }}
          width={400}
          padding={0}
          purpose="info"
        >
          <div className="account-dialog">
            <span className="eyebrow" style={{margin: 0}}>Your account</span>
            <div className="account-dialog-head">
              <span className="account-avatar" aria-hidden="true">
                <UserRound size={20} />
              </span>
              <div>
                <strong>{user.name}</strong>
                {user.email ? <span>{user.email}</span> : null}
              </div>
            </div>
            <p className="form-note" style={{margin: '0 0 18px'}}>
              You are logged in. Your cart and checkout are linked to this account.
            </p>
            <div className="flex gap-2 flex-wrap">
              <Button label="Go to checkout" href="/checkout" variant="primary" className="cb-btn" onClick={() => setAccountOpen(false)} />
              <Button
                label="Sign out"
                variant="secondary"
                icon={<LogOut size={15} />}
                onClick={() => void handleSignOut()}
              />
            </div>
          </div>
        </Dialog>
      ) : null}
    </header>
  );
}
