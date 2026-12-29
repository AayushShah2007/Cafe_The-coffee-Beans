import type {Metadata} from 'next';
import Link from 'next/link';
import {ArrowUpRight, Info} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {getPublicData} from '@/lib/data';
import {MenuBrowser} from '@/components/public/MenuBrowser';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Menu | Coffee, Sandwiches, Snacks & Desserts',
  description:
    'Browse the menu at The Coffee Bean, IC Colony Road, Borivali West. Hot and cold coffee, tea, shakes, sandwiches, snacks and desserts. Menu items marked sample are placeholders until verified by the café.',
  alternates: {canonical: '/menu'},
};

export default async function MenuPage({
  searchParams,
}: {
  searchParams: Promise<{category?: string; q?: string}>;
}) {
  const [{category, q}, {categories, items, source}] = await Promise.all([searchParams, getPublicData()]);
  const liveCount = items.filter((i) => !i.is_placeholder).length;

  return (
    <>
      <section className="page-hero">
        <div className="shell">
          <div className="breadcrumb">
            <Link href="/">Home</Link> / Menu
          </div>
          <span className="eyebrow" style={{marginTop: 22, color: 'var(--cb-orange)'}}>
            Food &amp; coffee
          </span>
          <h1 className="display display-lg">
            The menu<span style={{color: 'var(--cb-orange)'}}>.</span>
          </h1>
          <p className="lead">
            Hot coffee, cold coffee, tea, refreshers, shakes, sandwiches, snacks and desserts. Filter by category,
            search for a favourite and tap any dish for variants and add-ons.
          </p>
          <div className="hero-actions">
            <Button label="Order online" href="/checkout" variant="primary" size="lg" className="cb-btn" endContent={<ArrowUpRight size={16} />} />
            <Button label="Reserve a table" href="/reserve" variant="ghost" size="lg" className="cb-btn cb-btn-ghost-light" />
            <Button
              label="Call the café"
              href="tel:+919309217938"
              variant="ghost"
              size="lg"
              className="cb-btn cb-btn-ghost-light"
            />
          </div>
        </div>
      </section>

      <section className="section" style={{paddingTop: 56}} aria-labelledby="menu-heading">
        <div className="shell">
          <div className="social-head" style={{marginBottom: 24}}>
            <div>
              <span className="eyebrow">Browse &amp; discover</span>
              <h2 id="menu-heading" className="section-title">
                Find your next favourite.
              </h2>
            </div>
            <div style={{textAlign: 'right'}}>
              <span className="pill pill-dark">{items.length} dishes · {categories.length} categories</span>
              <p className="form-note" style={{margin: '8px 0 0'}}>
                {liveCount === items.length
                  ? 'Menu published by the café owner.'
                  : 'Sample placeholder menu until the owner verifies it.'}
              </p>
            </div>
          </div>

          <MenuBrowser
            categories={categories}
            items={items}
            initialCategory={category ?? 'all'}
            initialQuery={q ?? ''}
          />

          <div className="placeholder-note" style={{marginTop: 34, marginBottom: 0}}>
            <Info size={16} style={{flexShrink: 0, marginTop: 2}} />
            <span>
              <strong>How this menu works:</strong> every category, dish, price, variant, add-on and availability
              flag is stored in the café&apos;s Supabase database. When the owner updates an item in the staff
              dashboard, this page updates on the next visit. Current source:{' '}
              <strong>{source === 'supabase' ? 'live Supabase database' : 'built-in fallback (Supabase not configured yet)'}</strong>.
              Prices are in INR.
            </span>
          </div>
        </div>
      </section>

      <section className="section section-orange" style={{padding: '72px 0'}} aria-labelledby="menu-cta-heading">
        <div className="shell" style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap'}}>
          <div>
            <span className="eyebrow">Order online</span>
            <h2 id="menu-cta-heading" className="section-title" style={{fontSize: 'clamp(1.9rem, 3.6vw, 3rem)'}}>
              Craving something? Add it to your cart.
            </h2>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button label="Order online" href="/checkout" variant="primary" size="lg" className="cb-btn" />
            <Button label="Reserve a table" href="/reserve" variant="ghost" size="lg" className="cb-btn cb-btn-dark" />
            <Button label="Get directions" href="https://www.google.com/maps/dir/?api=1&destination=The+Coffee+Bean%2C+Rishabh+Raj+Astral%2C+IC+Colony+Rd%2C+Borivali+West%2C+Mumbai" target="_blank" rel="noopener noreferrer" variant="ghost" size="lg" className="cb-btn cb-btn-dark" />
          </div>
        </div>
      </section>
    </>
  );
}
