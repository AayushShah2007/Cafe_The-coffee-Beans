'use client';

import {useMemo, useState} from 'react';
import {useRouter} from 'next/navigation';
import {Globe2, Plus, Save, Trash2} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import type {WorkspaceData} from '@/lib/staff-types';
import type {WebsiteContent} from '@/lib/types';
import {saveWebsiteContentAction} from '@/app/actions/settings';

interface TestimonialDraft {
  quote: string;
  author: string;
  source: string;
}

interface ContentDraft {
  hero: {kicker: string; headline: string; subheadline: string; description: string; image_url: string};
  about: {heading: string; story: string; philosophy: string; coffee: string};
  social: {instagram_url: string; handle: string; posts: string[]};
  testimonials: TestimonialDraft[];
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function str(value: unknown, fallback = '') {
  return typeof value === 'string' ? value : fallback;
}

function buildDraft(data: WorkspaceData): ContentDraft {
  const rows = new Map(data.contentRows.map((r) => [r.key, r.value]));
  const content = Object.fromEntries(rows) as WebsiteContent;
  const hero = asRecord(content.hero);
  const about = asRecord(content.about);
  const social = asRecord(content.social);
  const testimonials = Array.isArray(content.testimonials) ? content.testimonials : [];
  return {
    hero: {
      kicker: str(hero.kicker),
      headline: str(hero.headline, 'Good coffee. Better connections.'),
      subheadline: str(hero.subheadline),
      description: str(hero.description),
      image_url: str(hero.image_url, '/images/hero-cafe.jpg'),
    },
    about: {
      heading: str(about.heading),
      story: str(about.story),
      philosophy: str(about.philosophy),
      coffee: str(about.coffee),
    },
    social: {
      instagram_url: str(social.instagram_url, data.settings?.instagram_url ?? ''),
      handle: str(social.handle),
      posts: Array.isArray(social.posts) ? social.posts.map((p) => str(p)).filter(Boolean).slice(0, 3) : [],
    },
    testimonials: testimonials.map((t) => {
      const rec = asRecord(t);
      return {quote: str(rec.quote), author: str(rec.author), source: str(rec.source)};
    }),
  };
}

export function WebsiteView({data}: {data: WorkspaceData}) {
  const router = useRouter();
  const toast = useToast();
  const initial = useMemo(() => buildDraft(data), [data]);
  const [draft, setDraft] = useState<ContentDraft>(initial);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  function update(next: ContentDraft) {
    setDraft(next);
    setDirty(true);
  }

  async function save() {
    setBusy(true);
    const result = await saveWebsiteContentAction({
      hero: {
        kicker: draft.hero.kicker.trim(),
        headline: draft.hero.headline.trim(),
        subheadline: draft.hero.subheadline.trim(),
        description: draft.hero.description.trim(),
        image_url: draft.hero.image_url.trim(),
      },
      about: {
        heading: draft.about.heading.trim(),
        story: draft.about.story.trim(),
        philosophy: draft.about.philosophy.trim(),
        coffee: draft.about.coffee.trim(),
      },
      social: {
        instagram_url: draft.social.instagram_url.trim(),
        handle: draft.social.handle.trim(),
        posts: draft.social.posts.map((p) => p.trim()).filter(Boolean),
      },
      testimonials: draft.testimonials
        .filter((t) => t.quote.trim() && t.author.trim())
        .map((t) => ({quote: t.quote.trim(), author: t.author.trim(), source: t.source.trim() || undefined})),
    });
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not save the website content.', type: 'error'});
      return;
    }
    toast({body: result.message ?? 'Website content saved and published.', type: 'info'});
    setDirty(false);
    router.refresh();
  }

  function reset() {
    setDraft(buildDraft(data));
    setDirty(false);
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="eyebrow">Website CMS</span>
          <h1>Website content</h1>
          <p>Edit the homepage hero, brand story, official Instagram links and testimonials. Saving revalidates the public pages immediately.</p>
        </div>
        <div className="page-actions">
          {dirty ? <span className="pill pill-warning">Unsaved changes</span> : <span className="pill pill-green">All changes saved</span>}
          <Button label="Reset" variant="secondary" isDisabled={!dirty || busy} onClick={reset} />
          <Button label={busy ? 'Saving…' : 'Save & publish'} variant="primary" icon={<Save size={15} />} isDisabled={busy || !dirty} onClick={save} />
        </div>
      </div>

      <div className="form-stack">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Homepage hero</h2>
              <p>The first thing visitors read. Keep claims truthful and specific to The Coffee Bean, IC Colony.</p>
            </div>
            <Globe2 size={17} color="var(--cb-orange-deep)" />
          </div>
          <div className="panel-body">
            <div className="form-grid">
              <TextInput label="Eyebrow / kicker" value={draft.hero.kicker} onChange={(v) => update({...draft, hero: {...draft.hero, kicker: v.slice(0, 100)}})} placeholder="Borivali West · Mumbai" width="100%" />
              <TextInput label="Headline" value={draft.hero.headline} onChange={(v) => update({...draft, hero: {...draft.hero, headline: v.slice(0, 120)}})} isRequired width="100%" />
              <TextInput label="Sub-headline" value={draft.hero.subheadline} onChange={(v) => update({...draft, hero: {...draft.hero, subheadline: v.slice(0, 200)}})} placeholder="A short supporting line" width="100%" />
              <TextInput label="Hero image URL" value={draft.hero.image_url} onChange={(v) => update({...draft, hero: {...draft.hero, image_url: v.slice(0, 500)}})} placeholder="/images/hero-cafe.jpg" width="100%" />
            </div>
            <div style={{marginTop: 12}}>
              <TextArea label="Short description" value={draft.hero.description} onChange={(v) => update({...draft, hero: {...draft.hero, description: v.slice(0, 600)}})} rows={3} width="100%" />
            </div>
            <p className="form-note">The current hero photo is a licensed placeholder. Replace it from the Gallery or point this field at an owner-uploaded image.</p>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>About &amp; brand story</h2>
              <p>Shown on the About page and the homepage story section. Do not add awards, history or reviews that the café has not verified.</p>
            </div>
          </div>
          <div className="panel-body">
            <TextInput label="About heading" value={draft.about.heading} onChange={(v) => update({...draft, about: {...draft.about, heading: v.slice(0, 160)}})} placeholder="A neighbourhood coffee room in IC Colony" width="100%" />
            <div className="form-grid" style={{marginTop: 12}}>
              <div>
                <TextArea label="Café story" value={draft.about.story} onChange={(v) => update({...draft, about: {...draft.about, story: v.slice(0, 900)}})} rows={4} width="100%" />
              </div>
              <div>
                <TextArea label="Brand philosophy" value={draft.about.philosophy} onChange={(v) => update({...draft, about: {...draft.about, philosophy: v.slice(0, 900)}})} rows={4} width="100%" />
              </div>
            </div>
            <div style={{marginTop: 12}}>
              <TextArea label="Coffee experience" value={draft.about.coffee} onChange={(v) => update({...draft, about: {...draft.about, coffee: v.slice(0, 900)}})} rows={3} width="100%" />
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Official Instagram</h2>
              <p>Only the verified café account or owner-managed links belong here. Embeds use official Instagram post/reel URLs.</p>
            </div>
          </div>
          <div className="panel-body">
            <div className="form-grid">
              <TextInput label="Instagram profile URL" value={draft.social.instagram_url} onChange={(v) => update({...draft, social: {...draft.social, instagram_url: v.slice(0, 300)}})} placeholder="https://www.instagram.com/thecoffeebean_borivali" width="100%" />
              <TextInput label="Handle shown on website" value={draft.social.handle} onChange={(v) => update({...draft, social: {...draft.social, handle: v.slice(0, 60)}})} placeholder="@thecoffeebean_borivali" width="100%" />
            </div>
            <div style={{marginTop: 14}}>
              <div className="card-label">Embedded posts (up to 3)</div>
              {[0, 1, 2].map((index) => (
                <div key={index} style={{marginBottom: 8}}>
                  <TextInput
                    label={`Instagram post or reel URL ${index + 1}`}
                    value={draft.social.posts[index] ?? ''}
                    onChange={(v) => {
                      const posts = [...draft.social.posts];
                      while (posts.length < 3) posts.push('');
                      posts[index] = v.slice(0, 400);
                      update({...draft, social: {...draft.social, posts}});
                    }}
                    placeholder={index === 0 ? 'https://www.instagram.com/p/DhSzOJ7h7DI/' : 'https://www.instagram.com/reel/…'}
                    width="100%"
                  />
                </div>
              ))}
              <p className="form-note">
                Verified embeds currently loaded in the seed: DhSzOJ7h7DI, DgzAYrril5E, Dg93ewfh1a_ from @thecoffeebean_borivali. Leave fields blank to show only the profile link.
              </p>
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Customer testimonials</h2>
              <p>Seeded testimonials are clearly labelled placeholder content. Replace them with real, permissioned guest quotes or leave the section empty.</p>
            </div>
            <Button
              label="Add testimonial"
              variant="secondary"
              size="sm"
              icon={<Plus size={14} />}
              isDisabled={draft.testimonials.length >= 12}
              onClick={() => update({...draft, testimonials: [...draft.testimonials, {quote: '', author: '', source: ''}]})}
            />
          </div>
          <div className="panel-body">
            {draft.testimonials.length === 0 ? (
              <p className="form-note" style={{margin: 0}}>No testimonials. The website will show an honest empty state instead of invented reviews.</p>
            ) : (
              <div className="form-stack">
                {draft.testimonials.map((t, index) => (
                  <div key={index} className="panel" style={{padding: 14}}>
                    <div className="flex items-center justify-between gap-2" style={{marginBottom: 8}}>
                      <strong style={{fontFamily: 'var(--cb-display)', fontSize: 13}}>Testimonial {index + 1}</strong>
                      <button
                        type="button"
                        className="cart-item-remove"
                        onClick={() => update({...draft, testimonials: draft.testimonials.filter((_, i) => i !== index)})}
                      >
                        <Trash2 size={13} /> Remove
                      </button>
                    </div>
                    <TextArea
                      label="Quote"
                      value={t.quote}
                      onChange={(v) => update({...draft, testimonials: draft.testimonials.map((x, i) => (i === index ? {...x, quote: v.slice(0, 500)} : x))})}
                      rows={2}
                      width="100%"
                    />
                    <div className="form-grid" style={{marginTop: 8}}>
                      <TextInput label="Guest name" value={t.author} onChange={(v) => update({...draft, testimonials: draft.testimonials.map((x, i) => (i === index ? {...x, author: v.slice(0, 80)} : x))})} width="100%" />
                      <TextInput label="Source (e.g. Google review, in-store)" value={t.source} onChange={(v) => update({...draft, testimonials: draft.testimonials.map((x, i) => (i === index ? {...x, source: v.slice(0, 80)} : x))})} width="100%" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <div className="flex justify-between items-center gap-3 flex-wrap">
          <p className="form-note" style={{margin: 0}}>Business name, address, phone, tax and invoice settings live in Settings.</p>
          <div className="flex gap-2">
            <Button label="Reset" variant="secondary" isDisabled={!dirty || busy} onClick={reset} />
            <Button label={busy ? 'Saving…' : 'Save & publish'} variant="primary" icon={<Save size={15} />} isDisabled={busy || !dirty} onClick={save} />
          </div>
        </div>
      </div>
    </div>
  );
}
