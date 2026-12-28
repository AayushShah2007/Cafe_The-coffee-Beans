'use client';

import {useMemo, useState} from 'react';
import {Info, Search, Sparkles} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Query} from '@lucasmarkes/hairline/react';
import {MenuItemCard} from './MenuCard';
import {MenuItemModal} from './MenuItemModal';
import type {MenuCategory, MenuItem} from '@/lib/types';

interface Props {
  categories: MenuCategory[];
  items: MenuItem[];
  initialCategory?: string;
  initialQuery?: string;
}

export function MenuBrowser({categories, items, initialCategory = 'all', initialQuery = ''}: Props) {
  const validInitial = categories.some((c) => c.slug === initialCategory) ? initialCategory : 'all';
  const [category, setCategory] = useState(validInitial);
  const [query, setQuery] = useState(initialQuery);
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [selected, setSelected] = useState<MenuItem | null>(null);

  const counts = useMemo(() => {
    const map: Record<string, number> = {all: items.length};
    for (const c of categories) map[c.slug] = items.filter((i) => i.category_id === c.id).length;
    return map;
  }, [categories, items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((item) => {
        if (category !== 'all' && item.category?.slug !== category) return false;
        if (featuredOnly && !item.is_featured) return false;
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          (item.description ?? '').toLowerCase().includes(q) ||
          (item.category?.name ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || a.sort_order - b.sort_order);
  }, [items, category, featuredOnly, query]);

  const activeCategory = categories.find((c) => c.slug === category);
  const hasPlaceholders = items.some((i) => i.is_placeholder);

  function clearFilters() {
    setCategory('all');
    setQuery('');
    setFeaturedOnly(false);
  }

  return (
    <div>
      {hasPlaceholders ? (
        <div className="placeholder-note">
          <Info size={16} style={{flexShrink: 0, marginTop: 2}} />
          <span>
            <strong>Sample menu.</strong> Dishes, prices and photos marked “Sample” are placeholders. The café owner
            replaces them with the verified menu from the staff dashboard.
          </span>
        </div>
      ) : null}

      <div className="menu-browser-toolbar">
        <div className="menu-search">
          <TextInput
            label="Search the menu"
            isLabelHidden
            type="search"
            value={query}
            onChange={(v) => setQuery(v)}
            placeholder="Search coffee, sandwiches, desserts…"
            startIcon={<Search size={16} />}
            hasClear
            enterKeyHint="search"
          />
        </div>
        <p className="form-note" style={{margin: 0}}>
          Showing <strong>{filtered.length}</strong> of {items.length} items
          {activeCategory ? ` in ${activeCategory.name}` : ''}
        </p>
      </div>

      <div className="menu-filters" role="group" aria-label="Filter menu by category">
        <button
          type="button"
          className={`filter-chip ${category === 'all' && !featuredOnly ? 'is-active' : ''}`}
          onClick={() => {
            setCategory('all');
            setFeaturedOnly(false);
          }}
        >
          All <span className="count">{counts.all}</span>
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`filter-chip ${category === c.slug ? 'is-active' : ''}`}
            onClick={() => {
              setCategory(c.slug);
              setFeaturedOnly(false);
            }}
          >
            {c.name} <span className="count">{counts[c.slug] ?? 0}</span>
          </button>
        ))}
        <button
          type="button"
          className={`filter-chip ${featuredOnly ? 'is-active' : ''}`}
          onClick={() => {
            setFeaturedOnly((v) => !v);
            setCategory('all');
          }}
        >
          <Sparkles size={11} style={{display: 'inline', marginRight: 4, verticalAlign: -1}} />
          Featured
        </button>
      </div>

      {filtered.length > 0 ? (
        <div className="menu-grid">
          {filtered.map((item) => (
            <MenuItemCard key={item.id} item={item} onClick={() => setSelected(item)} />
          ))}
        </div>
      ) : (
        <div className="empty-state-cb" style={{background: 'var(--cb-white)', border: '1px solid var(--cb-line)', borderRadius: 8}}>
          <div style={{width: 190, maxWidth: '55%', margin: '0 auto 6px'}}>
            <Query
              intensity={0.45}
              theme="light"
              label="Line drawing of a search hook looking for a dish"
              style={{['--hairline-plate' as string]: '#ffffff'}}
            />
          </div>
          <strong>No dishes match that search</strong>
          <p style={{margin: '0 0 14px'}}>Try another category or clear the filters to see the full menu.</p>
          <Button label="Clear filters" variant="secondary" size="sm" onClick={clearFilters} />
        </div>
      )}

      {selected ? <MenuItemModal key={selected.id} item={selected} onClose={() => setSelected(null)} /> : null}
    </div>
  );
}
