import type {Metadata} from 'next';
import Link from 'next/link';
import {ArrowUpRight} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {getPublicData} from '@/lib/data';
import {GalleryGrid} from '@/components/public/GalleryGrid';
import {InstagramEmbeds} from '@/components/public/InstagramEmbeds';
import {VERIFIED_BUSINESS} from '@/lib/constants';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Gallery | Inside The Coffee Bean, Borivali West',
  description:
    'Explore photos and reels from The Coffee Bean on IC Colony Road, Borivali West — coffee, food, interior and café atmosphere.',
  alternates: {canonical: '/gallery'},
};

export default async function GalleryPage() {
  const {gallery, content} = await getPublicData();
  const social = content.social ?? {};
  const sorted = [...gallery]
    .filter((g) => g.is_published)
    .sort((a, b) => a.sort_order - b.sort_order);

  return (
    <>
      <section className="page-hero">
        <div className="shell">
          <div className="breadcrumb">
            <Link href="/">Home</Link> / Gallery
          </div>
          <span className="eyebrow" style={{marginTop: 22, color: 'var(--cb-orange)'}}>
            Photos &amp; reels
          </span>
          <h1 className="display display-lg">
            A look inside<span style={{color: 'var(--cb-orange)'}}>.</span>
          </h1>
          <p className="lead">
            Coffee being poured, plates being shared and quiet corners waiting for you. Tap any frame to open it
            larger.
          </p>
        </div>
      </section>

      <section className="section" style={{paddingTop: 56}} aria-labelledby="gallery-grid-heading">
        <div className="shell">
          <div className="social-head">
            <div>
              <span className="eyebrow">The gallery</span>
              <h2 id="gallery-grid-heading" className="section-title">
                Moments from the café.
              </h2>
            </div>
            <span className="pill pill-dark">{sorted.length} items</span>
          </div>
          <GalleryGrid media={sorted} />
        </div>
      </section>

      <section className="section section-dark" aria-labelledby="gallery-social-heading">
        <div className="shell">
          <div className="social-head">
            <div>
              <span className="eyebrow">Reels &amp; updates</span>
              <h2 id="gallery-social-heading" className="section-title">
                More on <em>{social.handle || VERIFIED_BUSINESS.instagramHandle}</em>
              </h2>
            </div>
            <Button
              label="Open Instagram"
              href={social.instagram_url || VERIFIED_BUSINESS.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              variant="primary"
              className="cb-btn"
              endContent={<ArrowUpRight size={16} />}
            />
          </div>
          <InstagramEmbeds posts={social.posts ?? []} instagramUrl={social.instagram_url} handle={social.handle} />
        </div>
      </section>

      <section className="section section-orange" style={{padding: '72px 0'}}>
        <div className="shell" style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap'}}>
          <div>
            <span className="eyebrow">Be in the next frame</span>
            <h2 className="section-title" style={{fontSize: 'clamp(1.9rem, 3.6vw, 3rem)'}}>
              Your table is waiting.
            </h2>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button label="Reserve a table" href="/reserve" variant="primary" size="lg" className="cb-btn" />
            <Button label="Explore the menu" href="/menu" variant="ghost" size="lg" className="cb-btn cb-btn-dark" />
          </div>
        </div>
      </section>
    </>
  );
}
