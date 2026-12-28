'use client';

import Image from 'next/image';
import Link from 'next/link';
import {Coffee, Sparkles} from 'lucide-react';
import type {MenuItem} from '@/lib/types';
import {inr} from '@/lib/utils';

export function VegMark({isVeg}: {isVeg: boolean}) {
  return (
    <span
      className={`veg-mark ${isVeg ? '' : 'is-nonveg'}`}
      role="img"
      aria-label={isVeg ? 'Vegetarian' : 'Non-vegetarian'}
      title={isVeg ? 'Vegetarian' : 'Non-vegetarian'}
    />
  );
}

export function MenuItemCard({item, onClick}: {item: MenuItem; onClick?: () => void}) {
  const inner = (
    <>
      <div className="menu-card-media">
        {item.image_url ? (
          <Image
            src={item.image_url}
            alt={item.is_placeholder ? `Placeholder photo for ${item.name}` : item.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1100px) 50vw, 300px"
            style={{objectFit: 'cover'}}
          />
        ) : (
          <div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#9b8d7b'}}>
            <Coffee size={40} strokeWidth={1.3} />
          </div>
        )}
        <div className="menu-card-tags">
          {item.is_featured ? (
            <span className="tag-pill is-orange">
              <Sparkles size={10} /> Featured
            </span>
          ) : null}
          {item.is_placeholder ? <span className="tag-pill is-light">Sample</span> : null}
        </div>
      </div>
      <div className="menu-card-body">
        <div className="menu-card-head">
          <h3 className="menu-card-title">{item.name}</h3>
          <span className="menu-card-price">{inr(item.price)}</span>
        </div>
        <p className="menu-card-desc">{item.description || 'Ask our team about today’s preparation.'}</p>
        <div className="menu-card-foot">
          <span className="flex items-center gap-2">
            <VegMark isVeg={item.is_veg} />
            {item.category?.name ?? 'Café special'}
          </span>
          <span className={item.is_available ? '' : 'sold-out'}>
            {item.is_available ? (item.variants.length > 1 ? `${item.variants.length} sizes` : 'View') : 'Sold out'}
          </span>
        </div>
      </div>
    </>
  );

  if (!onClick) {
    return (
      <Link href="/menu" className="menu-card" aria-label={`See ${item.name} on the full menu`}>
        {inner}
      </Link>
    );
  }

  return (
    <button type="button" className="menu-card" onClick={onClick} aria-label={`View details for ${item.name}`}>
      {inner}
    </button>
  );
}
