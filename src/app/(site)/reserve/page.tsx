import type {Metadata} from 'next';
import Link from 'next/link';
import {CalendarCheck, Clock, MapPin, Phone, ShieldCheck} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {getPublicData} from '@/lib/data';
import {VERIFIED_BUSINESS} from '@/lib/constants';
import {ReservationForm} from '@/components/public/ReservationForm';
import {Reveal} from '@/components/public/Reveal';
import {Drawer} from '@lucasmarkes/hairline/react';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Reserve a Table | The Coffee Bean, Borivali West',
  description:
    'Request a table at The Coffee Bean, IC Colony Road, Borivali West. Send your preferred date, time and guest count — the café team reviews every request.',
  alternates: {canonical: '/reserve'},
};

export default async function ReservePage() {
  const {settings} = await getPublicData();

  return (
    <>
      <section className="page-hero">
        <div className="shell">
          <div className="breadcrumb">
            <Link href="/">Home</Link> / Reserve
          </div>
          <span className="eyebrow" style={{marginTop: 22, color: 'var(--cb-orange)'}}>
            Save your seat
          </span>
          <h1 className="display display-lg">
            Reserve a table<span style={{color: 'var(--cb-orange)'}}>.</span>
          </h1>
          <p className="lead">
            Tell us when you would like to visit and how many seats you need. The café team reviews every request
            and confirms it with you directly.
          </p>
        </div>
      </section>

      <section className="section" style={{paddingTop: 58}} aria-labelledby="reserve-form-heading">
        <div className="shell">
          <div className="grid-main-side" style={{gridTemplateColumns: 'minmax(0, 1.35fr) minmax(280px, 0.65fr)'}}>
            <Reveal>
              <div id="reserve-form-heading">
                <ReservationForm />
              </div>
            </Reveal>
            <Reveal delay={100}>
              <div className="form-stack">
                <div className="panel">
                  <div className="panel-head">
                    <div>
                      <h2>How it works</h2>
                      <p>Three simple steps — no automatic confirmation.</p>
                    </div>
                  </div>
                  <div className="panel-body">
                    <div className="kv-list">
                      <div className="flex gap-3" style={{alignItems: 'flex-start'}}>
                        <span className="staff-avatar">1</span>
                        <div>
                          <strong style={{fontFamily: 'var(--cb-display)', display: 'block'}}>Send your request</strong>
                          <span style={{fontSize: 13, color: 'var(--cb-muted)'}}>Choose date, time, guests and any special needs.</span>
                        </div>
                      </div>
                      <div className="flex gap-3" style={{alignItems: 'flex-start'}}>
                        <span className="staff-avatar" style={{background: '#191919', color: '#F2E9DB'}}>2</span>
                        <div>
                          <strong style={{fontFamily: 'var(--cb-display)', display: 'block'}}>The café reviews it</strong>
                          <span style={{fontSize: 13, color: 'var(--cb-muted)'}}>A manager or owner approves or declines the request. It stays “pending” until then.</span>
                        </div>
                      </div>
                      <div className="flex gap-3" style={{alignItems: 'flex-start'}}>
                        <span className="staff-avatar" style={{background: '#e5f1e2', color: '#2d6232'}}>3</span>
                        <div>
                          <strong style={{fontFamily: 'var(--cb-display)', display: 'block'}}>We contact you</strong>
                          <span style={{fontSize: 13, color: 'var(--cb-muted)'}}>The team confirms your table on the phone number you shared.</span>
                        </div>
                      </div>
                    </div>
                    <div className="placeholder-note" style={{marginTop: 18, marginBottom: 0}}>
                      <ShieldCheck size={16} style={{flexShrink: 0, marginTop: 2}} />
                      <span>
                        <strong>No auto-confirmation.</strong> A submitted request is never treated as a confirmed
                        booking. For same-day or large-group bookings, please call us.
                      </span>
                    </div>
                  </div>
                </div>

                <div className="panel">
                  <div className="panel-head">
                    <div>
                      <h2>Prefer to call?</h2>
                      <p>We are happy to help directly.</p>
                    </div>
                  </div>
                  <div className="panel-body">
                    <div className="kv-list">
                      <div className="kv-row">
                        <span className="flex items-center gap-2"><Phone size={14} /> Phone</span>
                        <span><a href={VERIFIED_BUSINESS.phoneHref} style={{textDecoration: 'underline'}}>{settings.phone}</a></span>
                      </div>
                      <div className="kv-row">
                        <span className="flex items-center gap-2"><Clock size={14} /> Hours</span>
                        <span>Daily · 11 AM – 12 AM</span>
                      </div>
                      <div className="kv-row">
                        <span className="flex items-center gap-2"><MapPin size={14} /> Address</span>
                        <span style={{maxWidth: 210}}>{settings.address}</span>
                      </div>
                      <div className="kv-row">
                        <span className="flex items-center gap-2"><CalendarCheck size={14} /> Walk-ins</span>
                        <span>Subject to availability</span>
                      </div>
                    </div>
                    <div style={{marginTop: 16}}>
                      <Button
                        label="Get directions"
                        href={settings.directions_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        variant="secondary"
                        width="100%"
                      />
                    </div>
                  </div>
                </div>

                <div className="about-hairline" style={{maxWidth: 280, margin: '0 auto', ['--hairline-plate' as string]: '#F2E9DB'}}>
                  <Drawer
                    intensity={0.4}
                    theme="light"
                    label="Interactive line illustration of a café counter drawer opening"
                  />
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  );
}
