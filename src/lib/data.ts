import {DEMO_CATEGORIES, DEMO_GALLERY, DEMO_MENU_ITEMS, DEMO_SETTINGS, DEMO_WEBSITE_CONTENT} from './demo-data';
import {isSupabaseConfigured} from './supabase/config';
import {createOptionalClient} from './supabase/server';
import type {
  CafeSettings,
  GalleryMedia,
  MenuAddon,
  MenuCategory,
  MenuItem,
  MenuVariant,
  WebsiteContent,
} from './types';

export interface PublicData {
  settings: CafeSettings;
  categories: MenuCategory[];
  items: MenuItem[];
  gallery: GalleryMedia[];
  content: WebsiteContent;
  source: 'supabase' | 'fallback';
}

function normaliseSettings(row: Record<string, unknown> | null | undefined): CafeSettings {
  const r = row ?? {};
  return {
    ...DEMO_SETTINGS,
    ...(r as Partial<CafeSettings>),
    opening_hours: (r.opening_hours as Record<string, string> | null) ?? DEMO_SETTINGS.opening_hours,
    tax_percent: Number(r.tax_percent ?? DEMO_SETTINGS.tax_percent),
    service_charge_percent: Number(r.service_charge_percent ?? DEMO_SETTINGS.service_charge_percent),
  };
}

export async function getPublicData(): Promise<PublicData> {
  if (!isSupabaseConfigured()) {
    return {
      settings: DEMO_SETTINGS,
      categories: DEMO_CATEGORIES,
      items: DEMO_MENU_ITEMS,
      gallery: DEMO_GALLERY,
      content: DEMO_WEBSITE_CONTENT,
      source: 'fallback',
    };
  }

  const supabase = await createOptionalClient();
  if (!supabase) {
    return {
      settings: DEMO_SETTINGS,
      categories: DEMO_CATEGORIES,
      items: DEMO_MENU_ITEMS,
      gallery: DEMO_GALLERY,
      content: DEMO_WEBSITE_CONTENT,
      source: 'fallback',
    };
  }

  const [settingsRes, categoriesRes, itemsRes, variantsRes, addonsRes, galleryRes, contentRes] = await Promise.all([
    supabase.from('cafe_settings').select('*').order('created_at', {ascending: true}).limit(1).maybeSingle(),
    supabase.from('menu_categories').select('id, name, slug, description, sort_order, is_active').eq('is_active', true).order('sort_order'),
    supabase.from('menu_items').select('*').order('sort_order'),
    supabase.from('menu_variants').select('*').order('price_delta'),
    supabase.from('menu_addons').select('*').eq('is_active', true).order('price'),
    supabase.from('gallery_media').select('*').eq('is_published', true).order('sort_order'),
    supabase.from('website_content').select('key, value'),
  ]);

  const categories = (categoriesRes.data as MenuCategory[] | null) ?? [];
  const variants = (variantsRes.data as MenuVariant[] | null) ?? [];
  const addons = (addonsRes.data as MenuAddon[] | null) ?? [];
  const rawItems = (itemsRes.data as Array<Record<string, unknown>> | null) ?? [];

  const items: MenuItem[] = rawItems.map((raw) => {
    const item = raw as unknown as MenuItem;
    return {
      ...item,
      price: Number(item.price),
      sort_order: Number(item.sort_order ?? 0),
      is_veg: Boolean(item.is_veg),
      is_available: Boolean(item.is_available),
      is_featured: Boolean(item.is_featured),
      is_placeholder: Boolean(item.is_placeholder),
      category: categories.find((c) => c.id === item.category_id),
      variants: variants.filter((v) => v.menu_item_id === item.id),
      addons: addons.filter((a) => a.menu_item_id === item.id),
    };
  });

  const content: WebsiteContent = {...DEMO_WEBSITE_CONTENT};
  for (const row of (contentRes.data as Array<{key: string; value: unknown}> | null) ?? []) {
    if (row.key === 'testimonials') {
      content.testimonials = Array.isArray(row.value) ? (row.value as WebsiteContent['testimonials']) : [];
    } else if (row.value && typeof row.value === 'object') {
      content[row.key] = {...(content[row.key] as object | undefined), ...(row.value as object)};
    }
  }

  return {
    settings: normaliseSettings(settingsRes.data as Record<string, unknown> | null),
    categories: categories.length ? categories : DEMO_CATEGORIES,
    items: items.length ? items : DEMO_MENU_ITEMS,
    gallery: ((galleryRes.data as GalleryMedia[] | null) ?? []).length
      ? ((galleryRes.data as GalleryMedia[] | null) ?? [])
      : DEMO_GALLERY,
    content,
    source: items.length ? 'supabase' : 'fallback',
  };
}
