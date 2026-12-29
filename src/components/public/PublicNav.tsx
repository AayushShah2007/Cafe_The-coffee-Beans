'use client';

import {useEffect, useState} from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {usePathname} from 'next/navigation';
import {Menu, ShoppingBag, X} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {useCart} from './CartProvider';

const links = [
  {href: '/', label: 'Home'},
  {href: '/about', label: 'About'},
  {href: '/menu', label: 'Menu'},
  {href: '/gallery', label: 'Gallery'},
  {href: '/contact', label: 'Contact'},
];

export function PublicNav() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const {count, openCart} = useCart();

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
    </header>
  );
}
