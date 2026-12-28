import type {Metadata} from 'next';
import Link from 'next/link';
import {Clock, Instagram, MapPin, Phone} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {getPublicData} from '@/lib/data';
import {VERIFIED_BUSINESS} from '@/lib/constants';
import {ContactForm} from '@/components/public/ContactForm';
import {Reveal} from '@/components/public/Reveal';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Contact & Visit | IC Colony Road, Borivali West',
  description:
    'Find The Coffee Bean at Shop No. 6, Rishabh Raj Astral, Road No. 3, IC Colony, Borivali West, Mumbai 400103. Call +91 93092 17938. Open daily 11 AM to 12 AM.',
  alternates: {canonical: '/contact'},
};

export default async function ContactPage() {
  const {settings, content} = await getPublicData();
  const social = content.social ?? {};
  const today = new Date().toLocaleDateString('en-US', {weekday: 'long'});

  return (
    <>
      <section className="page-hero">
        <div className="shell">
          <div className="breadcrumb">
            <Link href="/">Home</Link> / Contact
          </div>
          <span className="eyebrow" style={{marginTop: 22, color: 'var(--cb-orange)'}}>
            Contact &amp; visit
          </span>
          <h1 className="display display-lg">
            Find us on
            <br />
            <span style={{color: 'var(--cb-orange)'}}>IC Colony Road.</span>
          </h1>
          <p className="lead">
            Tucked into Rishabh Raj Astral in Borivali West. Walk in, call ahead or send us a message — we would
            love to hear from you.
          </p>
        </div>
      </section>

      <section id="visit" className="section" style={{paddingTop: 64}} aria-labelledby="contact-visit-heading">
        <div className="shell">
          <div className="location-grid" style={{alignItems: 'start'}}>
            <Reveal>
              <div className="location-info">
                <div>
                  <span className="eyebrow">Visit the café</span>
                  <h2 id="contact-visit-heading" className="section-title" style={{fontSize: 'clamp(2rem, 3.4vw, 3rem)'}}>
                    Here&apos;s where to find us.
                  </h2>
                </div>
                <div className="info-block">
                  <div className="info-label">
                    <MapPin size={12} style={{display: 'inline', marginRight: 6, verticalAlign: -1}} />
                    Address
                  </div>
                  <p className="info-value">{settings.address}</p>
                  <p className="info-sub">Landmark: Rishabh Raj Astral, Road No. 3, IC Colony.</p>
                  <div className="hero-actions" style={{marginTop: 14}}>
                    <Button
                      label="Get directions"
                      href={settings.directions_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="primary"
                      className="cb-btn"
                      endContent={<MapPin size={15} />}
                    />
                    <Button
                      label="View on Google Maps"
                      href={settings.map_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="secondary"
                      className="cb-btn"
                    />
                  </div>
                </div>
                <div className="info-block">
                  <div className="info-label">
                    <Phone size={12} style={{display: 'inline', marginRight: 6, verticalAlign: -1}} />
                    Call
                  </div>
                  <p className="info-value">
                    <a href={VERIFIED_BUSINESS.phoneHref}>{settings.phone}</a>
                  </p>
                  <p className="info-sub">For same-day tables, large groups and takeaway queries.</p>
                </div>
                <div className="info-block">
                  <div className="info-label">
                    <Clock size={12} style={{display: 'inline', marginRight: 6, verticalAlign: -1}} />
                    Opening hours
                  </div>
                  <div>
                    {Object.entries(settings.opening_hours ?? {}).map(([day, time]) => (
                      <div key={day} className={`hours-row ${day === today ? 'is-today' : ''}`}>
                        <span>{day}</span>
                        <span>{time}</span>
                      </div>
                    ))}
                  </div>
                  <p className="info-sub">Open every day, 11:00 AM to 12:00 AM. Hours as listed on Google Maps.</p>
                </div>
                <div className="info-block">
                  <div className="info-label">
                    <Instagram size={12} style={{display: 'inline', marginRight: 6, verticalAlign: -1}} />
                    Instagram
                  </div>
                  <p className="info-value">
                    <a href={social.instagram_url || VERIFIED_BUSINESS.instagramUrl} target="_blank" rel="noopener noreferrer">
                      {social.handle || VERIFIED_BUSINESS.instagramHandle}
                    </a>
                  </p>
                  <p className="info-sub">Official café account — daily specials and updates.</p>
                </div>
              </div>
            </Reveal>
            <Reveal delay={100}>
              <div className="map-frame" style={{minHeight: 420}}>
                <iframe
                  src={VERIFIED_BUSINESS.mapEmbedUrl}
                  title="Google Map showing The Coffee Bean at Shop No. 6, Rishabh Raj Astral, IC Colony Road, Borivali West"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                />
              </div>
              <div className="placeholder-note" style={{marginTop: 14, marginBottom: 0}}>
                <MapPin size={16} style={{flexShrink: 0, marginTop: 2}} />
                <span>
                  <strong>Exact Maps location:</strong> the map points to the café&apos;s Google Maps listing
                  (feature ID <span className="mono">{VERIFIED_BUSINESS.googleFeatureId}</span>). If the pin looks
                  off, use the directions button above.
                </span>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="section section-paper" aria-labelledby="contact-form-heading">
        <div className="shell split-grid" style={{alignItems: 'start'}}>
          <Reveal>
            <span className="eyebrow">Write to us</span>
            <h2 id="contact-form-heading" className="section-title">
              Questions, ideas or feedback?
            </h2>
            <p className="lead" style={{marginTop: 20}}>
              Planning a celebration, a work meeting or a big table? Send a message and the café team will reply.
              For urgent same-day requests, call us directly.
            </p>
            <div className="kv-list" style={{marginTop: 28, maxWidth: 420}}>
              <div className="kv-row">
                <span>Phone</span>
                <span>
                  <a href={VERIFIED_BUSINESS.phoneHref} style={{textDecoration: 'underline'}}>{settings.phone}</a>
                </span>
              </div>
              <div className="kv-row">
                <span>Hours</span>
                <span>Every day · 11 AM – 12 AM</span>
              </div>
              <div className="kv-row">
                <span>Table requests</span>
                <span>
                  <Link href="/reserve" style={{textDecoration: 'underline'}}>Use the reservation form</Link>
                </span>
              </div>
              <div className="kv-row">
                <span>Instagram</span>
                <span>{social.handle || VERIFIED_BUSINESS.instagramHandle}</span>
              </div>
            </div>
          </Reveal>
          <Reveal delay={100}>
            <ContactForm />
          </Reveal>
        </div>
      </section>
    </>
  );
}
