'use client';

import {useMemo, useState} from 'react';
import Image from 'next/image';
import {Coffee, Info} from 'lucide-react';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Button} from '@astryxdesign/core/Button';
import {VegMark} from './MenuCard';
import type {MenuItem} from '@/lib/types';
import {inr} from '@/lib/utils';

export function MenuItemModal({item, onClose}: {item: MenuItem; onClose: () => void}) {
  const defaultVariant = item.variants.find((v) => v.is_default) ?? item.variants[0];
  const [variantId, setVariantId] = useState<string>(defaultVariant?.id ?? '');
  const [addonIds, setAddonIds] = useState<string[]>([]);

  const variant = item.variants.find((v) => v.id === variantId) ?? defaultVariant;
  const selectedAddons = useMemo(
    () => item.addons.filter((a) => addonIds.includes(a.id)),
    [addonIds, item.addons],
  );
  const price = item.price + (variant?.price_delta ?? 0) + selectedAddons.reduce((sum, a) => sum + a.price, 0);

  return (
    <Dialog
      isOpen
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      width={860}
      padding={0}
      maxHeight="88dvh"
      purpose="info"
    >
      <div className="dish-modal">
        <div className="dish-modal-media">
          {item.image_url ? (
            <Image
              src={item.image_url}
              alt={item.is_placeholder ? `Placeholder photo for ${item.name}` : item.name}
              fill
              sizes="(max-width: 720px) 100vw, 380px"
              style={{objectFit: 'cover'}}
            />
          ) : (
            <div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#9b8d7b'}}>
              <Coffee size={56} strokeWidth={1.2} />
            </div>
          )}
        </div>
        <div className="dish-modal-body">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <span className="flex items-center gap-2" style={{fontSize: 12, color: 'var(--cb-muted)'}}>
              <VegMark isVeg={item.is_veg} />
              {item.is_veg ? 'Vegetarian' : 'Non-vegetarian'} · {item.category?.name ?? 'Café menu'}
            </span>
            {item.is_placeholder ? <span className="pill pill-orange">Sample item</span> : null}
          </div>

          <h3>{item.name}</h3>
          <p style={{color: 'var(--cb-muted)', fontSize: 14.5, lineHeight: 1.65, margin: 0}}>
            {item.description || 'Ask our team about today’s preparation.'}
          </p>

          {item.is_placeholder ? (
            <div className="placeholder-note" style={{marginTop: 16, marginBottom: 0}}>
              <Info size={15} style={{flexShrink: 0, marginTop: 2}} />
              <span>
                This dish, its description and price are sample placeholders. The café updates the verified menu
                from its staff dashboard.
              </span>
            </div>
          ) : null}

          {!item.is_available ? (
            <p className="form-error" style={{marginTop: 16}}>
              This item is currently unavailable. Ask our team for today’s alternatives.
            </p>
          ) : null}

          {item.variants.length > 0 || item.addons.length > 0 ? (
            <div className="dish-options">
              {item.variants.length > 0 ? (
                <fieldset className="dish-option-group" style={{border: 0, padding: 0, margin: 0}}>
                  <h4>Choose a size or style</h4>
                  {item.variants.map((v) => (
                    <label key={v.id} className="option-row">
                      <span className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`variant-${item.id}`}
                          checked={variant?.id === v.id}
                          onChange={() => setVariantId(v.id)}
                        />
                        {v.name}
                      </span>
                      <span>{v.price_delta === 0 ? 'Included' : `+ ${inr(v.price_delta)}`}</span>
                    </label>
                  ))}
                </fieldset>
              ) : null}

              {item.addons.length > 0 ? (
                <fieldset className="dish-option-group" style={{border: 0, padding: 0, margin: 0}}>
                  <h4>Make it yours</h4>
                  {item.addons.map((a) => (
                    <label key={a.id} className="option-row">
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={addonIds.includes(a.id)}
                          onChange={(e) =>
                            setAddonIds((prev) =>
                              e.target.checked ? [...prev, a.id] : prev.filter((id) => id !== a.id),
                            )
                          }
                        />
                        {a.name}
                      </span>
                      <span>+ {inr(a.price)}</span>
                    </label>
                  ))}
                </fieldset>
              ) : null}
            </div>
          ) : null}

          <div className="dish-modal-foot">
            <div>
              <div style={{fontSize: 10.5, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--cb-muted)'}}>
                Your selection
              </div>
              <div className="dish-modal-price">{inr(price)}</div>
            </div>
            <div className="flex gap-2 flex-wrap">
              <Button label="Close" variant="ghost" size="md" onClick={onClose} />
              <Button
                label="Reserve a table"
                href="/reserve"
                                variant="primary"
                size="md"
                className="cb-btn"
                isDisabled={!item.is_available}
              />
            </div>
          </div>
          <p className="form-note" style={{marginTop: 12, marginBottom: 0}}>
            Menu browsing only. Order and pay at the café — no online payment is collected here.
          </p>
        </div>
      </div>
    </Dialog>
  );
}
