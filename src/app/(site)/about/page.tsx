import type {Metadata} from 'next';
import Image from 'next/image';
import Link from 'next/link';
import {ArrowUpRight, Coffee, HeartHandshake, Leaf, MapPin, Sparkles} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {Turntable} from '@lucasmarkes/hairline/react';
import {getPublicData} from '@/lib/data';
import {Reveal} from '@/components/public/Reveal';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'About Us | A Neighbourhood Café in Borivali West',
  description:
    'Meet The Coffee Bean — a fully vegetarian, independent café on IC Colony Road, Borivali West. Our approach to coffee, food and neighbourhood hospitality.',
  alternates: {canonical: '/about'},
};

export default async function AboutPage() {
  const {content, settings, items} = await getPublicData();
  const about = content.about ?? {};
  const hasPlaceholders = items.some((i) => i.is_placeholder);

  return (
    <>
      <section className="page-hero">
        <div className="shell">
          <div className="breadcrumb">
            <Link href="/">Home</Link> / About
          </div>
          <span className="eyebrow" style={{marginTop: 22, color: 'var(--cb-orange)'}}>
            About The Coffee Bean
          </span>
          <h1 className="display display-lg">
            Coffee, community &amp;
            <br />
            the everyday <span style={{color: 'var(--cb-orange)'}}>pause.</span>
          </h1>
          <p className="lead">
            An independent, fully vegetarian café on IC Colony Road — made for slow mornings, long catch-ups and
            properly brewed coffee.
          </p>
        </div>
      </section>

      <section className="section" aria-labelledby="story-heading">
        <div className="shell split-grid">
          <Reveal>
            <div className="about-collage">
              <Image
                src="/images/hero-cafe.jpg"
                alt="Placeholder photograph of the café interior with orange seating and warm light"
                width={900}
                height={720}
                sizes="(max-width: 900px) 90vw, 520px"
                className="about-img-main"
              />
              <Image
                src="/images/barista.jpg"
                alt="Placeholder photograph of a barista preparing coffee"
                width={600}
                height={480}
                sizes="(max-width: 900px) 52vw, 300px"
                className="about-img-small"
              />
              <div className="about-badge">
                Your everyday
                <br />
                coffee destination
              </div>
            </div>
          </Reveal>
          <Reveal delay={100}>
            <span className="eyebrow">Our story</span>
            <h2 id="story-heading" className="section-title">
              {about.heading || 'A neighbourhood café, built around the daily ritual.'}
            </h2>
            <p className="lead" style={{marginTop: 22}}>
              {about.story ||
                'The Coffee Bean is an independent café on IC Colony Road in Borivali West. We are a fully vegetarian café, created for the everyday pause: a properly made coffee, a warm plate and a table where conversations can run long.'}
            </p>
            <p style={{color: 'var(--cb-muted)', marginTop: 16}}>
              {about.philosophy ||
                'We believe a café should feel local. Our approach is simple — make each cup with care, keep the welcome warm and give the neighbourhood a place to return to.'}
            </p>
            <div className="placeholder-note" style={{marginTop: 22, marginBottom: 0}}>
              <Sparkles size={16} style={{flexShrink: 0, marginTop: 2}} />
              <span>
                <strong>Owner-editable story.</strong> This introduction is placeholder brand copy until the café
                owner publishes its own verified story from Website content. The name, address, phone, hours and
                Instagram account are verified from the cafe&apos;s public listings.
              </span>
            </div>
          </Reveal>
        </div>
      </section>

      <section
        className="section section-orange"
        style={{backgroundImage: 'url("/images/cafe-counter.jpg")'}}
        aria-labelledby="philosophy-heading"
      >
        <div className="shell">
          <Reveal>
            <span className="eyebrow">Brand philosophy</span>
            <h2 id="philosophy-heading" className="section-title" style={{maxWidth: 880}}>
              Make each cup with care. Keep the welcome warm.
            </h2>
          </Reveal>
          <div className="grid-3 section-gap" style={{marginTop: 44}}>
            {[
              {
                icon: <Coffee size={22} />,
                title: 'Made to order',
                text: 'Coffee should taste like coffee. Every espresso, cold brew and shake is prepared fresh when you order it — never sitting around.',
              },
              {
                icon: <HeartHandshake size={22} />,
                title: 'Local at heart',
                text: 'We are a neighbourhood café, not a chain. Our goal is to be the kind of place you can walk into alone, with a laptop or with the whole group.',
              },
              {
                icon: <Leaf size={22} />,
                title: 'Entirely vegetarian',
                text: 'The café is 100% vegetarian. From toasted sandwiches to desserts, our menu is built around familiar comfort food with a little extra care.',
              },
            ].map((point, i) => (
              <Reveal key={point.title} delay={i * 80}>
                <article className="philosophy-card">
                  <div className="philosophy-icon">{point.icon}</div>
                  <h3>{point.title}</h3>
                  <p>{point.text}</p>
                </article>
              </Reveal>
            ))}
          </div>
          <p className="form-note" style={{color: '#443421', marginTop: 24, marginBottom: 0}}>
            These three principles are editable placeholder copy for the owner to replace with the café&apos;s own
            words. No awards, history dates or founder claims have been invented.
          </p>
        </div>
      </section>

      <section className="band" aria-labelledby="coffee-exp-heading">
        <div className="band-media">
          <Image src="/images/latte-art.jpg" alt="" fill sizes="100vw" />
        </div>
        <div className="shell band-inner" style={{gridTemplateColumns: '1fr'}}>
          <Reveal>
            <span className="eyebrow">The coffee experience</span>
            <h2 id="coffee-exp-heading" className="section-title" style={{maxWidth: 820}}>
              From the first grind <em>to the last sip.</em>
            </h2>
            <p className="lead" style={{marginTop: 20}}>
              {about.coffee ||
                'From a classic cappuccino to a slow-brewed filter cup, every drink is made to order. Come for the espresso; stay for the extra ten minutes.'}
            </p>
            <div className="story-mosaic section-gap">
              <figure className="story-tile story-tile-wide">
                <Image src="/images/spread.jpg" alt="Placeholder photograph of coffee and food on a dark café table" width={900} height={620} sizes="(max-width: 760px) 100vw, 50vw" />
                <figcaption>Placeholder photo · coffee &amp; plates</figcaption>
              </figure>
              <figure className="story-tile">
                <Image src="/images/latte-art.jpg" alt="Placeholder photograph of milk being poured into a latte" width={700} height={520} sizes="(max-width: 760px) 50vw, 280px" />
                <figcaption>Placeholder photo · the pour</figcaption>
              </figure>
              <figure className="story-tile">
                <Image src="/images/coffee-beans.jpg" alt="Placeholder photograph of roasted coffee beans" width={700} height={520} sizes="(max-width: 760px) 50vw, 280px" />
                <figcaption>Placeholder photo · roasted beans</figcaption>
              </figure>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section section-paper" aria-labelledby="spaces-heading">
        <div className="shell">
          <div className="social-head">
            <Reveal>
              <span className="eyebrow">Inside &amp; on the table</span>
              <h2 id="spaces-heading" className="section-title">
                The café, in pictures.
              </h2>
            </Reveal>
            <Reveal delay={80}>
              <p className="lead" style={{maxWidth: 410}}>
                {hasPlaceholders
                  ? 'These are clearly labelled placeholder photographs. Once the owner uploads real café photos from the gallery manager, they replace these images here and across the site.'
                  : 'Real café photographs managed by the owner from the staff gallery.'}
              </p>
            </Reveal>
          </div>
          <Reveal>
            <div className="story-gallery">
              {[
                {src: '/images/cafe-window.jpg', title: 'The window seat', tag: 'Interior'},
                {src: '/images/sandwich.jpg', title: 'Something toasted', tag: 'Food'},
                {src: '/images/hero-cafe.jpg', title: 'The room', tag: 'Interior'},
                {src: '/images/iced-coffee.jpg', title: 'Something cold', tag: 'Beverage'},
                {src: '/images/friends-cafe.jpg', title: 'A table for friends', tag: 'Atmosphere'},
                {src: '/images/croissant.jpg', title: 'Something golden', tag: 'Food'},
              ].map((pic, i) => (
                <figure key={pic.src} className={`story-gallery-item ${i === 0 || i === 3 ? 'is-tall' : ''}`}>
                  <Image
                    src={pic.src}
                    alt={`Placeholder photo: ${pic.title}`}
                    width={800}
                    height={i === 0 || i === 3 ? 1000 : 760}
                    sizes="(max-width: 700px) 100vw, (max-width: 1000px) 50vw, 33vw"
                  />
                  <figcaption>
                    <span>{pic.tag} · Placeholder</span>
                    <strong>{pic.title}</strong>
                  </figcaption>
                </figure>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section" aria-labelledby="facts-heading">
        <div className="shell split-grid">
          <Reveal>
            <span className="eyebrow">Good to know</span>
            <h2 id="facts-heading" className="section-title">
              A few things we can say for certain.
            </h2>
            <p className="lead" style={{marginTop: 20}}>
              We only publish facts we can verify. Everything else stays clearly marked as editable until the café
              owner confirms it.
            </p>
            <div className="kv-list" style={{marginTop: 26, maxWidth: 520}}>
              <div className="kv-row">
                <span>Name</span>
                <span>{settings.business_name}</span>
              </div>
              <div className="kv-row">
                <span>Location</span>
                <span>IC Colony Road, Borivali West</span>
              </div>
              <div className="kv-row">
                <span>Open</span>
                <span>Every day · 11 AM – 12 AM</span>
              </div>
              <div className="kv-row">
                <span>Food</span>
                <span>Fully vegetarian café</span>
              </div>
              <div className="kv-row">
                <span>Instagram</span>
                <span>
                  <a href={settings.instagram_url} target="_blank" rel="noopener noreferrer" style={{textDecoration: 'underline'}}>
                    @thecoffeebean_borivali
                  </a>
                </span>
              </div>
            </div>
          </Reveal>
          <Reveal delay={100}>
            <div className="about-hairline" style={{maxWidth: 420, margin: '0 auto', ['--hairline-plate' as string]: '#F2E9DB'}}>
              <Turntable
                intensity={0.4}
                theme="light"
                label="Interactive line illustration of coffee cups turning on a tray"
              />
            </div>
            <div className="form-panel" style={{marginTop: 20}}>
              <div className="flex items-center gap-2" style={{color: 'var(--cb-orange-deep)'}}>
                <MapPin size={17} />
                <span className="eyebrow" style={{margin: 0}}>Visit</span>
              </div>
              <p style={{fontFamily: 'var(--cb-display)', fontSize: 20, lineHeight: 1.35, letterSpacing: '-0.02em', margin: '12px 0 16px'}}>
                {settings.address}
              </p>
              <div className="flex gap-2 flex-wrap">
                <Button
                  label="Reserve a table"
                  href="/reserve"
                                    variant="primary"
                  className="cb-btn"
                  endContent={<ArrowUpRight size={15} />}
                />
                <Button
                  label="Get directions"
                  href={settings.directions_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="secondary"
                  className="cb-btn"
                />
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section
        className="section section-dark"
        aria-labelledby="about-cta-heading"
        style={{padding: '80px 0', backgroundImage: 'url("/images/barista.jpg")'}}
      >
        <div className="shell" style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 28, flexWrap: 'wrap'}}>
          <div>
            <span className="eyebrow">See you soon</span>
            <h2 id="about-cta-heading" className="section-title" style={{fontSize: 'clamp(2rem, 4vw, 3.4rem)'}}>
              Come by for a cup.
            </h2>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button label="Explore the menu" href="/menu" variant="primary" size="lg" className="cb-btn" />
            <Button
              label="Find the café"
              href={settings.directions_url}
              target="_blank"
              rel="noopener noreferrer"
              variant="ghost"
              size="lg"
              className="cb-btn cb-btn-ghost-light"
            />
          </div>
        </div>
      </section>
    </>
  );
}
