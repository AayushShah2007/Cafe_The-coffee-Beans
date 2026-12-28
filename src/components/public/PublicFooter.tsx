import Link from 'next/link';
import Image from 'next/image';
import {Instagram, MapPin, Phone} from 'lucide-react';
import type {CafeSettings} from '@/lib/types';
import {VERIFIED_BUSINESS} from '@/lib/constants';

export function PublicFooter({settings}: {settings: CafeSettings}) {
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="shell">
        <div className="footer-top">
          <div>
            <Link href="/" className="brand-lockup" aria-label="The Coffee Bean — home">
              <Image src="/logo-mark.svg" alt="" width={40} height={40} />
              <span className="brand-text">
                <span className="brand-name">THE COFFEE BEAN</span>
                <span className="brand-sub">Est. in Borivali West</span>
              </span>
            </Link>
            <p className="footer-headline">
              Good coffee.
              <br />
              <span>Better connections.</span>
            </p>
            <p style={{color: '#b9b0a4', fontSize: 14, maxWidth: 380, lineHeight: 1.65}}>
              {settings.tagline || 'Your everyday coffee destination.'} Find us on IC Colony Road for freshly
              brewed coffee, comforting vegetarian plates and a seat that feels like yours.
            </p>
          </div>

          <div className="footer-col">
            <h4>Explore</h4>
            <Link href="/">Home</Link>
            <Link href="/about">About us</Link>
            <Link href="/menu">Menu</Link>
            <Link href="/gallery">Gallery</Link>
            <Link href="/contact">Contact</Link>
            <Link href="/reserve">Reserve a table</Link>
          </div>

          <div className="footer-col">
            <h4>Visit</h4>
            <p>{settings.address}</p>
            <a href={`tel:${settings.phone.replace(/\s/g, '')}`}>
              <Phone size={13} style={{display: 'inline', marginRight: 6}} />
              {settings.phone}
            </a>
            <p>{settings.opening_hours?.Monday ? 'Open every day · 11 AM – 12 AM' : 'See contact page for hours'}</p>
            <a href={settings.directions_url} target="_blank" rel="noopener noreferrer">
              <MapPin size={13} style={{display: 'inline', marginRight: 6}} />
              Get directions
            </a>
          </div>

          <div className="footer-col">
            <h4>Follow the café</h4>
            <a href={settings.instagram_url || VERIFIED_BUSINESS.instagramUrl} target="_blank" rel="noopener noreferrer">
              <Instagram size={14} style={{display: 'inline', marginRight: 7}} />
              {VERIFIED_BUSINESS.instagramHandle}
            </a>
            <p style={{marginTop: 14}}>
              Tag us in your café moments. Official Instagram posts are embedded on our homepage.
            </p>
            <p style={{fontSize: 12, color: '#8e877d'}}>
              Staff access?{' '}
              <Link href="/staff/login" style={{display: 'inline', color: '#E5A15B', textDecoration: 'underline'}}>
                Staff login
              </Link>
            </p>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {year} {settings.business_name}. All rights reserved.</span>
          <span>
            Placeholder menu and photos are labelled and replaceable by the café owner. Business details verified
            from the café&apos;s Google Maps listing.
          </span>
        </div>
      </div>
    </footer>
  );
}
