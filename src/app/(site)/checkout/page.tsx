import type {Metadata} from 'next';
import Link from 'next/link';
import {Clock, MapPin} from 'lucide-react';
import {getPublicData} from '@/lib/data';
import {CheckoutView} from '@/components/public/CheckoutView';
import {VERIFIED_BUSINESS} from '@/lib/constants';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Checkout | Order Online from The Coffee Bean',
  description:
    'Review your cart, choose takeaway or delivery and place an order with The Coffee Bean, IC Colony Road, Borivali West.',
  alternates: {canonical: '/checkout'},
  robots: {index: false, follow: false},
};

export default async function CheckoutPage() {
  const {settings} = await getPublicData();

  return (
    <>
      <section className="page-hero">
        <div className="shell">
          <div className="breadcrumb">
            <Link href="/">Home</Link> / <Link href="/menu">Menu</Link> / Checkout
          </div>
          <span className="eyebrow" style={{marginTop: 22, color: 'var(--cb-orange)'}}>
            Order online
          </span>
          <h1 className="display display-lg">
            Checkout<span style={{color: 'var(--cb-orange)'}}>.</span>
          </h1>
          <p className="lead">
            Review your cart, add your details and send the order to the café kitchen. Pick it up at the counter or
            get it delivered.
          </p>
          <div className="hero-actions">
            <span className="pill pill-dark">
              <Clock size={12} style={{display: 'inline', marginRight: 5, verticalAlign: -1}} />
              Open daily · 11 AM – 12 AM
            </span>
            <span className="pill pill-dark">
              <MapPin size={12} style={{display: 'inline', marginRight: 5, verticalAlign: -1}} />
              {VERIFIED_BUSINESS.shortAddress}
            </span>
          </div>
        </div>
      </section>

      <section className="section" style={{paddingTop: 56}} aria-labelledby="checkout-heading">
        <div className="shell">
          <h2 id="checkout-heading" className="sr-only">
            Checkout
          </h2>
          <CheckoutView
            taxPercent={Number(settings.tax_percent ?? 0)}
            servicePercent={Number(settings.service_charge_percent ?? 0)}
            cafeName={settings.business_name || 'The Coffee Bean'}
          />
        </div>
      </section>
    </>
  );
}
