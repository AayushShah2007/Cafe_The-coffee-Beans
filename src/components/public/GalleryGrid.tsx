'use client';

import {useMemo, useState} from 'react';
import Image from 'next/image';
import {Eye, Info, Play} from 'lucide-react';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Button} from '@astryxdesign/core/Button';
import {Turntable} from '@lucasmarkes/hairline/react';
import type {GalleryMedia} from '@/lib/types';
import {GALLERY_CATEGORIES} from '@/lib/constants';

export function GalleryGrid({media}: {media: GalleryMedia[]}) {
  const categories = useMemo(() => {
    const present = new Set(media.map((m) => m.category));
    return ['All', ...GALLERY_CATEGORIES.filter((c) => present.has(c)), ...Array.from(present).filter((c) => !GALLERY_CATEGORIES.includes(c))];
  }, [media]);
  const [category, setCategory] = useState('All');
  const [selected, setSelected] = useState<GalleryMedia | null>(null);

  const filtered = useMemo(
    () => (category === 'All' ? media : media.filter((m) => m.category === category)),
    [category, media],
  );
  const hasPlaceholders = media.some((m) => m.is_placeholder);

  return (
    <div>
      {hasPlaceholders ? (
        <div className="placeholder-note">
          <Info size={16} style={{flexShrink: 0, marginTop: 2}} />
          <span>
            <strong>Temporary gallery photos.</strong> Items marked “Placeholder” are licensed stock or generated
            images. The café owner can upload real café photos and reels, reorder them and remove placeholders from
            the staff gallery manager.
          </span>
        </div>
      ) : null}

      <div className="menu-filters" role="group" aria-label="Filter gallery by category">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            className={`filter-chip ${category === c ? 'is-active' : ''}`}
            onClick={() => setCategory(c)}
          >
            {c} <span className="count">{c === 'All' ? media.length : media.filter((m) => m.category === c).length}</span>
          </button>
        ))}
      </div>

      {filtered.length ? (
        <div className="gallery-masonry">
          {filtered.map((m, i) => (
            <button
              type="button"
              key={m.id}
              className="gallery-tile"
              onClick={() => setSelected(m)}
              aria-label={`Open ${m.title} in lightbox`}
            >
              {m.media_type === 'video' ? (
                <>
                  <video src={m.url} poster={m.thumbnail_url ?? undefined} muted playsInline loop autoPlay preload="metadata" />
                  <span className="tag-pill is-orange" style={{position: 'absolute', top: 12, left: 12, zIndex: 2}}>
                    <Play size={10} /> Reel / video
                  </span>
                </>
              ) : (
                <Image
                  src={m.url}
                  alt={m.is_placeholder ? `Placeholder photo: ${m.title}` : m.caption || m.title}
                  width={800}
                  height={i % 3 === 0 ? 1000 : i % 3 === 1 ? 820 : 900}
                  sizes="(max-width: 560px) 100vw, (max-width: 900px) 50vw, 33vw"
                  style={{width: '100%', height: 'auto'}}
                />
              )}
              {m.is_placeholder ? <span className="tag-pill is-light gallery-ph">Placeholder</span> : null}
              <span className="gallery-tile-caption">
                <span>{m.category}</span>
                <strong>{m.title}</strong>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="empty-state-cb" style={{background: 'var(--cb-white)', border: '1px solid var(--cb-line)', borderRadius: 8}}>
          <div style={{width: 190, maxWidth: '55%', margin: '0 auto 6px'}}>
            <Turntable
              intensity={0.45}
              theme="light"
              label="Interactive line illustration of empty frames turning"
              style={{['--hairline-plate' as string]: '#ffffff'}}
            />
          </div>
          <strong>No photos in this category yet</strong>
          <p style={{margin: '0 0 14px'}}>Choose another category to keep exploring the café.</p>
          <Button label="Show all photos" variant="secondary" size="sm" onClick={() => setCategory('All')} />
        </div>
      )}

      {selected ? (
        <Dialog
          isOpen
          onOpenChange={(open) => {
            if (!open) setSelected(null);
          }}
          width={940}
          padding={0}
          maxHeight="90dvh"
          purpose="info"
        >
          <div className="gallery-modal-media">
            {selected.media_type === 'video' ? (
              <video src={selected.url} poster={selected.thumbnail_url ?? undefined} controls autoPlay playsInline />
            ) : (
              <Image
                src={selected.url}
                alt={selected.is_placeholder ? `Placeholder photo: ${selected.title}` : selected.caption || selected.title}
                width={1400}
                height={1000}
                sizes="940px"
                style={{width: '100%', height: 'auto', maxHeight: '62dvh', objectFit: 'contain'}}
              />
            )}
          </div>
          <div className="gallery-modal-caption">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <span className="eyebrow" style={{marginBottom: 6}}>{selected.category}</span>
                <h3>{selected.title}</h3>
                {selected.caption ? <p style={{color: 'var(--cb-muted)', margin: '4px 0 0', fontSize: 14}}>{selected.caption}</p> : null}
                {selected.is_placeholder ? (
                  <p className="form-note" style={{margin: '8px 0 0'}}>
                    Placeholder media — not a photograph of the actual café. Replaceable by the owner.
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <span className="pill pill-neutral">
                  <Eye size={11} /> {selected.media_type === 'video' ? 'Video' : 'Photo'}
                </span>
                <Button label="Close" variant="secondary" size="sm" onClick={() => setSelected(null)} />
              </div>
            </div>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
