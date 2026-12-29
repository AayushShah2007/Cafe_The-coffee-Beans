import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowUpRight,
  Clock,
  Coffee,
  Leaf,
  MapPin,
  Phone,
  Quote,
  Star,
  UtensilsCrossed,
} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {Terrain} from '@lucasmarkes/hairline/react';
import {getPublicData} from '@/lib/data';
import {VERIFIED_BUSINESS, BRAND} from '@/lib/constants';
import {SITE_URL} from '@/lib/supabase/config';
import {inr} from '@/lib/utils';
import type {MenuItem} from '@/lib/types';
import {Reveal} from '@/components/public/Reveal';
import {MenuItemCard} from '@/components/public/MenuCard';
import {InstagramEmbeds} from '@/components/public/InstagramEmbeds';

export const dynamic = 'force-dynamic';

function splitHeadline(headline: string) {
  const clean = headline.trim().replace(/\s+/g, ' ');
  const sentences = clean.split(/(?<=\.)\s+/).filter(Boolean);
  if (sentences.length >= 2) {
    return [sentences[0], sentences.slice(1).join(' ')];
  }
  const words = clean.split(' ');
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
}

export default async function HomePage() {
  const {settings, items, categories, gallery, content} = await getPublicData();
  const hero = content.hero ?? {};
  const about = content.about ?? {};
  const social = content.social ?? {};
  const [lineOne, lineTwo] = splitHeadline(hero.headline || 'GOOD COFFEE. BETTER CONNECTIONS.');

  const coffeeItems = items.filter((i) => i.category?.slug.includes('coffee'));
  const featuredCoffee = [
    ...coffeeItems.filter((i) => i.is_featured),
    ...coffeeItems.filter((i) => !i.is_featured),
  ].slice(0, 4);
  const foodCats = ['sandwiches', 'snacks', 'desserts'];
  const foodItems = items.filter((i) => foodCats.includes(i.category?.slug ?? ''));
  const featuredFood = [
    ...foodItems.filter((i) => i.is_featured),
    ...foodItems.filter((i) => !i.is_featured),
  ].slice(0, 4);
  const popular = [
    ...items.filter((i) => i.is_featured),
    ...items.filter((i) => !i.is_featured),
  ].slice(0, 4);
  const galleryPreview = [...gallery]
    .filter((g) => g.is_published)
    .sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || a.sort_order - b.sort_order)
    .slice(0, 6);
  const testimonials = Array.isArray(content.testimonials) ? content.testimonials : [];
  const today = new Date().toLocaleDateString('en-US', {weekday: 'long'});
  const heroImage = hero.image_url || '/images/hero-cafe.jpg';

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    '@id': `${SITE_URL}/#restaurant`,
    name: settings.business_name,
    url: SITE_URL,
    image: [`${SITE_URL}/images/hero-cafe.jpg`, `${SITE_URL}/images/spread.jpg`],
    servesCuisine: ['Cafe', 'Coffee', 'Vegetarian'],
    priceRange: '₹₹',
    telephone: settings.phone,
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Shop No. 6, Rishabh Raj Astral, Road No. 3, IC Colony',
      addressLocality: 'Borivali West, Mumbai',
      addressRegion: 'Maharashtra',
      postalCode: '400103',
      addressCountry: 'IN',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: settings.latitude ?? VERIFIED_BUSINESS.latitude,
      longitude: settings.longitude ?? VERIFIED_BUSINESS.longitude,
    },
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        opens: '11:00',
        closes: '00:00',
      },
    ],
    sameAs: [settings.instagram_url, settings.map_url].filter(Boolean),
    hasMap: settings.map_url || VERIFIED_BUSINESS.mapsUrl,
    menu: `${SITE_URL}/menu`,
    acceptsReservations: `${SITE_URL}/reserve`,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{__html: JSON.stringify(structuredData).replace(/</g, '\\u003c')}}
      />

      {/* 1. HERO */}
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-bg">
          <Image
            src={heroImage}
            alt="Placeholder photograph of a contemporary urban café interior with warm light and orange seating"
            fill
            priority
            sizes="100vw"
          />
        </div>
        <div className="shell hero-content">
          <div className="hero-kicker">
            <span className="dot" />
            {hero.kicker || 'Borivali West · Mumbai'}
            <span style={{opacity: 0.55}}>· Official café website</span>
          </div>
          <h1 id="hero-title" className="hero-title">
            {lineOne.replace(/\.$/, '')}
            <span className="line-orange">.</span>
            <br />
            {lineTwo.replace(/\.$/, '')}
            <span className="line-orange">.</span>
          </h1>
          <div className="hero-bottom">
            <div>
              <p className="hero-copy">
                {hero.description ||
                  'A neighbourhood café for slow mornings, busy catch-ups and everything in between. Freshly brewed coffee, comforting plates and a seat that feels like yours.'}
              </p>
              <div className="hero-actions">
                <Button
                  label="Explore Menu"
                  href="/menu"
                                    variant="primary"
                  size="lg"
                  className="cb-btn"
                  endContent={<ArrowUpRight size={17} />}
                />
                <Button
                  label="Find Us"
                  href={settings.directions_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="ghost"
                  size="lg"
                  className="cb-btn cb-btn-ghost-light"
                  endContent={<MapPin size={16} />}
                />
              </div>
            </div>
            <div className="hero-meta">
              <span>Open every day</span>
              <strong>11:00 AM — 12:00 AM</strong>
              <span>IC Colony Rd · Borivali West</span>
              <a href="#about" className="hero-scroll" aria-label="Scroll to our story">
                Scroll to discover <ArrowDown size={15} />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Marquee */}
      <div className="marquee" aria-hidden="true">
        <div className="marquee-track">
          {[0, 1].map((group) => (
            <div key={group} style={{display: 'flex', gap: 34}}>
              <span className="marquee-item">Specialty coffee</span>
              <span className="marquee-item">Freshly made plates</span>
              <span className="marquee-item">100% vegetarian café</span>
              <span className="marquee-item">Open daily · 11 AM to 12 AM</span>
              <span className="marquee-item">IC Colony · Borivali West</span>
            </div>
          ))}
        </div>
      </div>

      {/* 2. ABOUT */}
      <section id="about" className="section" aria-labelledby="about-heading">
        <div className="shell split-grid">
          <Reveal>
            <div className="about-collage">
              <Image
                src="/images/spread.jpg"
                alt="Placeholder overhead photograph of coffee, a toasted sandwich and a croissant on a dark table"
                width={900}
                height={720}
                sizes="(max-width: 900px) 90vw, 520px"
                className="about-img-main"
              />
              <Image
                src="/images/cafe-window.jpg"
                alt="Placeholder photograph of a café seating area"
                width={600}
                height={480}
                sizes="(max-width: 900px) 52vw, 300px"
                className="about-img-small"
              />
              <div className="about-badge">
                100% vegetarian
                <br />
                café
              </div>
            </div>
          </Reveal>
          <Reveal delay={100}>
            <span className="eyebrow">Our story</span>
            <h2 id="about-heading" className="section-title">
              More than coffee. <em>A place to belong.</em>
            </h2>
            <p className="lead" style={{marginTop: 22}}>
              {about.story ||
                'The Coffee Bean is an independent café on IC Colony Road in Borivali West, created for the everyday pause: a properly made coffee, a warm plate and a table where conversations can run long.'}
            </p>
            <p style={{color: 'var(--cb-muted)', marginTop: 16, maxWidth: '58ch'}}>
              {about.philosophy ||
                'We believe a café should feel local. Make each cup with care, keep the welcome warm and give the neighbourhood a place to return to.'}
            </p>
            <div
              className="about-hairline"
              style={{['--hairline-plate' as string]: '#F2E9DB'}}
            >
              <Terrain
                intensity={0.42}
                theme="light"
                label="Interactive line illustration of coffee beans rising like a small landscape"
              />
            </div>
            <div className="about-points">
              <div className="about-point">
                <strong>Every day</strong>
                <span>11 AM – 12 AM</span>
              </div>
              <div className="about-point">
                <strong>IC Colony</strong>
                <span>Borivali West, Mumbai</span>
              </div>
              <div className="about-point">
                <strong>Pure veg</strong>
                <span>Fully vegetarian café</span>
              </div>
            </div>
            <div style={{marginTop: 28}}>
              <Link href="/about" className="text-link">
                Read our story <ArrowUpRight size={14} />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 3. FEATURED COFFEE */}
      <section className="band" aria-labelledby="coffee-heading">
        <div className="band-media">
          <Image src="/images/coffee-beans.jpg" alt="" fill sizes="100vw" />
        </div>
        <div className="shell band-inner">
          <Reveal>
            <span className="eyebrow">From the coffee bar</span>
            <h2 id="coffee-heading" className="section-title">
              Brewed with care. <em>Poured with purpose.</em>
            </h2>
            <p className="lead" style={{marginTop: 18}}>
              {about.coffee ||
                'From a classic cappuccino to a slow-brewed filter cup, every drink is made to order. Come for the espresso; stay for the extra ten minutes.'}
            </p>
            <div className="feature-list">
              {featuredCoffee.map((item: MenuItem, idx: number) => (
                <div className="feature-row" key={item.id}>
                  <span className="num">0{idx + 1}</span>
                  <div>
                    <h3>{item.name}</h3>
                    <p>{item.description}</p>
                  </div>
                  <span className="price">{inr(item.price)}</span>
                </div>
              ))}
            </div>
            <div style={{marginTop: 26}}>
              <Button
                label="See the full menu"
                href="/menu"
                                variant="primary"
                className="cb-btn"
                endContent={<ArrowUpRight size={16} />}
              />
            </div>
          </Reveal>
          <Reveal delay={120} className="band-stamp">
            <span>Freshly brewed</span>
            <strong>Every single time.</strong>
            <span style={{color: '#c7beb2', letterSpacing: '0.04em', textTransform: 'none'}}>
              Hot, iced or blended — made when you order.
            </span>
          </Reveal>
        </div>
      </section>

      {/* 4. FEATURED FOOD */}
      <section className="section section-paper" aria-labelledby="food-heading">
        <div className="shell">
          <div className="social-head">
            <Reveal>
              <span className="eyebrow">From the kitchen</span>
              <h2 id="food-heading" className="section-title">
                Comfort food, <em>done properly.</em>
              </h2>
            </Reveal>
            <Reveal delay={80}>
              <p className="lead" style={{maxWidth: 420}}>
                Toasted, grilled and generously filled. Our kitchen keeps it vegetarian, comforting and made to
                order — the perfect partner to your cup.
              </p>
            </Reveal>
          </div>
          <Reveal>
            <div className="menu-grid">
              {featuredFood.map((item) => (
                <MenuItemCard key={item.id} item={item} onClick={undefined} />
              ))}
            </div>
            <p className="form-note" style={{marginTop: 18}}>
              Sample items are placeholders. See the{' '}
              <Link href="/menu" style={{textDecoration: 'underline'}}>
                menu page
              </Link>{' '}
              to explore every category and current availability.
            </p>
          </Reveal>
        </div>
      </section>

      {/* 5. POPULAR MENU */}
      <section className="section" aria-labelledby="popular-heading">
        <div className="shell">
          <div className="social-head">
            <Reveal>
              <span className="eyebrow">Crowd favourites</span>
              <h2 id="popular-heading" className="section-title">
                The popular table.
              </h2>
            </Reveal>
            <Reveal delay={80}>
              <Link href="/menu" className="text-link">
                Explore all {items.length} dishes <ArrowUpRight size={14} />
              </Link>
            </Reveal>
          </div>
          <Reveal>
            <div className="menu-grid">
              {popular.map((item) => (
                <MenuItemCard key={item.id} item={item} onClick={undefined} />
              ))}
            </div>
          </Reveal>
          <div className="menu-filters" style={{marginTop: 28, marginBottom: 0}}>
            {categories.slice(0, 8).map((cat) => (
              <Link key={cat.id} href={`/menu?category=${cat.slug}`} className="filter-chip">
                {cat.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 6. GALLERY */}
      <section className="section-tight" aria-labelledby="gallery-heading">
        <div className="shell">
          <div className="social-head">
            <Reveal>
              <span className="eyebrow">Inside the café</span>
              <h2 id="gallery-heading" className="section-title">
                A look around.
              </h2>
            </Reveal>
            <Reveal delay={80}>
              <Link href="/gallery" className="text-link">
                Open full gallery <ArrowUpRight size={14} />
              </Link>
            </Reveal>
          </div>
          <Reveal>
            <div className="gallery-masonry">
              {galleryPreview.map((media) => (
                <Link key={media.id} href="/gallery" className="gallery-tile">
                  {media.media_type === 'video' ? (
                    <video src={media.url} poster={media.thumbnail_url ?? undefined} muted playsInline loop autoPlay preload="metadata" />
                  ) : (
                    <Image
                      src={media.url}
                      alt={media.caption || media.title}
                      width={800}
                      height={media.sort_order % 2 === 0 ? 1000 : 800}
                      sizes="(max-width: 560px) 100vw, (max-width: 900px) 50vw, 33vw"
                      style={{width: '100%', height: 'auto'}}
                    />
                  )}
                  {media.is_placeholder ? (
                    <span className="tag-pill is-light gallery-ph">Placeholder</span>
                  ) : null}
                  <span className="gallery-tile-caption">
                    <span>{media.category}</span>
                    <strong>{media.title}</strong>
                  </span>
                </Link>
              ))}
            </div>
          </Reveal>
          <p className="form-note" style={{marginTop: 8}}>
            Photos marked “Placeholder” are licensed stock images used until the café uploads its own photos.
          </p>
        </div>
      </section>

      {/* 7. SOCIAL MEDIA */}
      <section className="section social-media-section section-dark" aria-labelledby="social-heading">
        <div className="social-media-bg" aria-hidden="true">
          <Image src="/images/hero-cafe.jpg" alt="" fill sizes="100vw" />
        </div>
        <div className="shell">
          <div className="social-head">
            <div>
              <span className="eyebrow">On Instagram</span>
              <h2 id="social-heading" className="section-title">
                Fresh from <em>{social.handle || VERIFIED_BUSINESS.instagramHandle}</em>
              </h2>
            </div>
            <Button
              label="Follow on Instagram"
              href={social.instagram_url || VERIFIED_BUSINESS.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              variant="primary"
              className="cb-btn"
              endContent={<ArrowUpRight size={16} />}
            />
          </div>
          <InstagramEmbeds
            posts={social.posts ?? []}
            instagramUrl={social.instagram_url}
            handle={social.handle}
          />
          <p className="form-note" style={{color: '#9c9489', marginTop: 16}}>
            Official public Instagram posts are loaded directly from Instagram. Tap a post to open it on the café&apos;s
            profile.
          </p>
        </div>
      </section>

      {/* 8. GUEST WORDS */}
      <section className="section" aria-labelledby="reviews-heading">
        <div className="shell">
          <div className="social-head">
            <div>
              <span className="eyebrow">Guest words</span>
              <h2 id="reviews-heading" className="section-title">
                What people say.
              </h2>
            </div>
          </div>
          <div className="grid-2">
            <Reveal>
              <div className="review-card">
                <div>
                  <div className="review-score">{VERIFIED_BUSINESS.googleRating.toFixed(1)}</div>
                  <div className="review-stars" aria-label={`${VERIFIED_BUSINESS.googleRating} out of 5 stars`}>
                    {[0, 1, 2, 3, 4].map((i) => (
                      <Star key={i} size={15} fill="currentColor" strokeWidth={0} />
                    ))}
                  </div>
                  <span style={{fontSize: 12, color: 'var(--cb-muted)'}}>
                    {VERIFIED_BUSINESS.googleReviewCount} Google reviews
                  </span>
                </div>
                <div>
                  <span className="pill pill-orange">Verified Google listing</span>
                  <p style={{fontFamily: 'var(--cb-display)', fontSize: 19, lineHeight: 1.35, margin: '12px 0 8px', letterSpacing: '-0.02em'}}>
                    Rated {VERIFIED_BUSINESS.googleRating.toFixed(1)} on Google by guests at the IC Colony café.
                  </p>
                  <p style={{fontSize: 13, color: 'var(--cb-muted)', margin: '0 0 14px'}}>
                    We do not invent testimonials. Read real reviews on the café&apos;s Google Maps listing.
                  </p>
                  <a href={settings.map_url || VERIFIED_BUSINESS.mapsUrl} target="_blank" rel="noopener noreferrer" className="text-link">
                    Read reviews on Google <ArrowUpRight size={14} />
                  </a>
                </div>
              </div>
            </Reveal>
            <Reveal delay={100}>
              {testimonials.length > 0 ? (
                <div className="form-stack">
                  {testimonials.slice(0, 2).map((t, i) => (
                    <figure key={`${t.author}-${i}`} className="review-quote" style={{margin: 0}}>
                      <Quote size={20} color="var(--cb-orange-deep)" style={{marginBottom: 8}} />
                      <p>{t.quote}</p>
                      <figcaption style={{fontSize: 12, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--cb-muted)'}}>
                        {t.author}
                        {t.source ? ` · ${t.source}` : ''}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              ) : (
                <div className="review-quote">
                  <Quote size={20} color="var(--cb-orange-deep)" style={{marginBottom: 8}} />
                  <p>“Good coffee. Better connections.”</p>
                  <span>{settings.business_name} · {BRAND.tagline}</span>
                  <p style={{fontFamily: 'var(--cb-body)', fontSize: 13, letterSpacing: 0, color: 'var(--cb-muted)', marginTop: 14, marginBottom: 0}}>
                    Verified guest quotes can be added by the café owner from the staff dashboard. Nothing on this
                    page is a fabricated review.
                  </p>
                </div>
              )}
            </Reveal>
          </div>
        </div>
      </section>

      {/* 9. LOCATION */}
      <section id="visit" className="section section-paper" aria-labelledby="visit-heading">
        <div className="shell">
          <div className="social-head">
            <div>
              <span className="eyebrow">Find the café</span>
              <h2 id="visit-heading" className="section-title">
                Come say hello.
              </h2>
            </div>
            <Button
              label="Reserve a table"
              href="/reserve"
                            variant="primary"
              className="cb-btn"
              endContent={<ArrowUpRight size={16} />}
            />
          </div>
          <div className="location-grid">
            <Reveal>
              <div className="location-info">
                <div className="info-block">
                  <div className="info-label">Address</div>
                  <p className="info-value">{settings.address}</p>
                  <p className="info-sub">Shop No. 6, Rishabh Raj Astral · IC Colony Road</p>
                </div>
                <div className="info-block">
                  <div className="info-label">Hours</div>
                  <div>
                    {Object.entries(settings.opening_hours ?? {}).map(([day, time]) => (
                      <div key={day} className={`hours-row ${day === today ? 'is-today' : ''}`}>
                        <span>{day}</span>
                        <span>{time}</span>
                      </div>
                    ))}
                  </div>
                  <p className="info-sub">Hours as listed on Google Maps. Call ahead on holidays.</p>
                </div>
                <div className="info-block">
                  <div className="info-label">Call or write</div>
                  <p className="info-value">
                    <a href={`tel:${settings.phone.replace(/\s/g, '')}`}>{settings.phone}</a>
                  </p>
                  <p className="info-sub">
                    <a href={`https://wa.me/919309217938`} target="_blank" rel="noopener noreferrer">
                      Message on WhatsApp
                    </a>{' '}
                    · {social.handle || VERIFIED_BUSINESS.instagramHandle}
                  </p>
                </div>
                <div className="hero-actions" style={{marginTop: 0}}>
                  <Button
                    label="Get directions"
                    href={settings.directions_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    variant="primary"
                    className="cb-btn"
                    endContent={<MapPin size={16} />}
                  />
                  <Button
                    label="Call the café"
                    href={`tel:${settings.phone.replace(/\s/g, '')}`}
                    variant="ghost"
                    className="cb-btn cb-btn-dark"
                    endContent={<Phone size={15} />}
                  />
                </div>
              </div>
            </Reveal>
            <Reveal delay={100}>
              <div className="map-frame">
                <iframe
                  src={VERIFIED_BUSINESS.mapEmbedUrl}
                  title="Google Map showing The Coffee Bean at Rishabh Raj Astral, IC Colony Road, Borivali West"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                />
              </div>
              <div className="flex items-center gap-3 flex-wrap" style={{marginTop: 12, fontSize: 12, color: 'var(--cb-muted)'}}>
                <span className="flex items-center gap-2">
                  <Clock size={13} /> Open daily · 11 AM – 12 AM
                </span>
                <span className="flex items-center gap-2">
                  <Leaf size={13} /> Fully vegetarian
                </span>
                <span className="flex items-center gap-2">
                  <Coffee size={13} /> Coffee · Tea · Shakes
                </span>
                <span className="flex items-center gap-2">
                  <UtensilsCrossed size={13} /> Sandwiches · Snacks · Desserts
                </span>
              </div>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  );
}
