import {BRAND, VERIFIED_BUSINESS} from './constants';
import type {
  CafeSettings,
  GalleryMedia,
  MenuCategory,
  MenuItem,
  WebsiteContent,
} from './types';

/**
 * Fallback content used ONLY when Supabase environment variables are absent.
 * The business identity below is verified from the supplied Google Maps listing.
 * Menu, prices and photographic media are clearly labelled placeholders.
 */
export const DEMO_SETTINGS: CafeSettings = {
  id: '00000000-0000-4000-8000-000000000001',
  branch_id: '00000000-0000-4000-8000-000000000010',
  business_name: VERIFIED_BUSINESS.name,
  tagline: BRAND.tagline,
  address: VERIFIED_BUSINESS.address,
  phone: VERIFIED_BUSINESS.phone,
  email: null,
  instagram_url: VERIFIED_BUSINESS.instagramUrl,
  map_url: VERIFIED_BUSINESS.mapsUrl,
  directions_url: VERIFIED_BUSINESS.directionsUrl,
  latitude: VERIFIED_BUSINESS.latitude,
  longitude: VERIFIED_BUSINESS.longitude,
  opening_hours: {
    Monday: '11:00–00:00',
    Tuesday: '11:00–00:00',
    Wednesday: '11:00–00:00',
    Thursday: '11:00–00:00',
    Friday: '11:00–00:00',
    Saturday: '11:00–00:00',
    Sunday: '11:00–00:00',
  },
  tax_percent: 5,
  service_charge_percent: 0,
  currency: 'INR',
  invoice_prefix: 'TCB',
  gst_number: null,
};

export const DEMO_CATEGORIES: MenuCategory[] = [
  {id: 'cat-hot-coffee', name: 'Hot Coffee', slug: 'hot-coffee', description: 'Espresso-led classics, pulled fresh to order.', sort_order: 1, is_active: true},
  {id: 'cat-cold-coffee', name: 'Cold Coffee', slug: 'cold-coffee', description: 'Slow-brewed, shaken and poured over ice.', sort_order: 2, is_active: true},
  {id: 'cat-tea', name: 'Tea', slug: 'tea', description: 'Comforting brews for every hour.', sort_order: 3, is_active: true},
  {id: 'cat-refreshers', name: 'Refreshers', slug: 'refreshers', description: 'Bright, cool and fruit-forward.', sort_order: 4, is_active: true},
  {id: 'cat-shakes', name: 'Shakes', slug: 'shakes', description: 'Thick, creamy and made to order.', sort_order: 5, is_active: true},
  {id: 'cat-sandwiches', name: 'Sandwiches', slug: 'sandwiches', description: 'Grilled, toasted and generously filled.', sort_order: 6, is_active: true},
  {id: 'cat-snacks', name: 'Snacks', slug: 'snacks', description: 'Easy bites for long conversations.', sort_order: 7, is_active: true},
  {id: 'cat-desserts', name: 'Desserts', slug: 'desserts', description: 'Something sweet to finish on.', sort_order: 8, is_active: true},
];

type SeedItem = Omit<MenuItem, 'category' | 'variants' | 'addons'> & {
  variants?: Array<{name: string; price_delta: number; is_default?: boolean}>;
  addons?: Array<{name: string; price: number}>;
};

const seed: SeedItem[] = [
  {
    id: 'item-cappuccino', category_id: 'cat-hot-coffee', name: 'Classic Cappuccino', slug: 'classic-cappuccino',
    description: 'A balanced double shot with steamed milk and a velvet layer of foam.',
    price: 180, image_url: '/images/latte-art.jpg', is_veg: true, is_available: true, is_featured: true, is_placeholder: true, sort_order: 1,
    variants: [{name: 'Regular', price_delta: 0, is_default: true}, {name: 'Large', price_delta: 50}],
    addons: [{name: 'Extra espresso shot', price: 40}, {name: 'Hazelnut syrup', price: 30}],
  },
  {
    id: 'item-flat-white', category_id: 'cat-hot-coffee', name: 'Flat White', slug: 'flat-white',
    description: 'Richer and silkier, with a higher coffee-to-milk ratio.',
    price: 200, image_url: '/images/coffee-cup.jpg', is_veg: true, is_available: true, is_featured: false, is_placeholder: true, sort_order: 2,
    variants: [{name: 'Regular', price_delta: 0, is_default: true}, {name: 'Large', price_delta: 50}],
    addons: [{name: 'Extra espresso shot', price: 40}],
  },
  {
    id: 'item-filter-coffee', category_id: 'cat-hot-coffee', name: 'Slow Brewed Filter Coffee', slug: 'slow-brewed-filter-coffee',
    description: 'A clean, aromatic cup brewed in small batches through the day.',
    price: 140, image_url: '/images/coffee-beans.jpg', is_veg: true, is_available: true, is_featured: false, is_placeholder: true, sort_order: 3,
    variants: [{name: 'Regular', price_delta: 0, is_default: true}], addons: [],
  },
  {
    id: 'item-iced-latte', category_id: 'cat-cold-coffee', name: 'Iced Café Latte', slug: 'iced-cafe-latte',
    description: 'Double espresso poured over chilled milk and ice for a smooth, easy finish.',
    price: 210, image_url: '/images/iced-coffee.jpg', is_veg: true, is_available: true, is_featured: true, is_placeholder: true, sort_order: 1,
    variants: [{name: 'Regular', price_delta: 0, is_default: true}, {name: 'Large', price_delta: 60}],
    addons: [{name: 'Vanilla syrup', price: 30}, {name: 'Extra espresso shot', price: 40}],
  },
  {
    id: 'item-cold-coffee', category_id: 'cat-cold-coffee', name: 'Creamy Cold Coffee', slug: 'creamy-cold-coffee',
    description: 'Thick, frothy and generously blended — the crowd-pleasing classic.',
    price: 190, image_url: '/images/iced-coffee.jpg', is_veg: true, is_available: true, is_featured: false, is_placeholder: true, sort_order: 2,
    variants: [{name: 'Regular', price_delta: 0, is_default: true}, {name: 'Large', price_delta: 50}],
    addons: [{name: 'Chocolate drizzle', price: 25}, {name: 'Ice cream scoop', price: 50}],
  },
  {
    id: 'item-masala-chai', category_id: 'cat-tea', name: 'Masala Chai', slug: 'masala-chai',
    description: 'Slow-simmered black tea with ginger, cardamom and warm spices.',
    price: 110, image_url: '/images/tea.jpg', is_veg: true, is_available: true, is_featured: false, is_placeholder: true, sort_order: 1,
    variants: [{name: 'Cutting', price_delta: 0, is_default: true}, {name: 'Full', price_delta: 30}],
    addons: [{name: 'Extra ginger', price: 15}],
  },
  {
    id: 'item-green-tea', category_id: 'cat-tea', name: 'Himalayan Green Tea', slug: 'himalayan-green-tea',
    description: 'Light, clean and floral — served as a delicate loose-leaf infusion.',
    price: 130, image_url: '/images/tea.jpg', is_veg: true, is_available: true, is_featured: false, is_placeholder: true, sort_order: 2,
    variants: [{name: 'Regular', price_delta: 0, is_default: true}], addons: [{name: 'Honey', price: 20}],
  },
  {
    id: 'item-blood-orange', category_id: 'cat-refreshers', name: 'Citrus Sunrise Cooler', slug: 'citrus-sunrise-cooler',
    description: 'Fresh orange and lime shaken with mint, soda and a pinch of black salt.',
    price: 170, image_url: '/images/coffee-cup.jpg', is_veg: true, is_available: true, is_featured: true, is_placeholder: true, sort_order: 1,
    variants: [{name: 'Regular', price_delta: 0, is_default: true}], addons: [{name: 'Extra mint', price: 15}],
  },
  {
    id: 'item-oreo-shake', category_id: 'cat-shakes', name: 'Cookie Crunch Shake', slug: 'cookie-crunch-shake',
    description: 'Chilled milk, vanilla ice cream and crushed chocolate sandwich cookies.',
    price: 230, image_url: '/images/milkshake.jpg', is_veg: true, is_available: true, is_featured: false, is_placeholder: true, sort_order: 1,
    variants: [{name: 'Regular', price_delta: 0, is_default: true}, {name: 'Large', price_delta: 60}],
    addons: [{name: 'Whipped cream', price: 30}, {name: 'Chocolate drizzle', price: 25}],
  },
  {
    id: 'item-paneer-sandwich', category_id: 'cat-sandwiches', name: 'Tandoori Paneer Melt', slug: 'tandoori-paneer-melt',
    description: 'Char-grilled paneer, smoky tandoori mayo and melted cheese on toasted sourdough.',
    price: 260, image_url: '/images/sandwich.jpg', is_veg: true, is_available: true, is_featured: true, is_placeholder: true, sort_order: 1,
    variants: [{name: 'Classic', price_delta: 0, is_default: true}, {name: 'With fries', price_delta: 70}],
    addons: [{name: 'Extra cheese', price: 40}, {name: 'Jalapeños', price: 25}],
  },
  {
    id: 'item-corn-sandwich', category_id: 'cat-sandwiches', name: 'Corn & Cheese Toastie', slug: 'corn-cheese-toastie',
    description: 'Sweet corn, creamy cheese and cracked pepper pressed between buttered bread.',
    price: 220, image_url: '/images/sandwich.jpg', is_veg: true, is_available: true, is_featured: false, is_placeholder: true, sort_order: 2,
    variants: [{name: 'Classic', price_delta: 0, is_default: true}], addons: [{name: 'Extra cheese', price: 40}],
  },
  {
    id: 'item-croissant', category_id: 'cat-snacks', name: 'Butter Croissant', slug: 'butter-croissant',
    description: 'Flaky, golden and baked until crisp outside, soft and layered inside.',
    price: 180, image_url: '/images/croissant.jpg', is_veg: true, is_available: true, is_featured: true, is_placeholder: true, sort_order: 1,
    variants: [{name: 'Plain', price_delta: 0, is_default: true}, {name: 'With Nutella', price_delta: 60}], addons: [],
  },
  {
    id: 'item-loaded-fries', category_id: 'cat-snacks', name: 'Loaded Peri-Peri Fries', slug: 'loaded-peri-peri-fries',
    description: 'Crisp fries tossed in peri-peri, topped with cheese sauce and herbs.',
    price: 230, image_url: '/images/fries.jpg', is_veg: true, is_available: true, is_featured: false, is_placeholder: true, sort_order: 2,
    variants: [{name: 'Regular', price_delta: 0, is_default: true}, {name: 'Sharing', price_delta: 100}],
    addons: [{name: 'Cheese dip', price: 40}],
  },
  {
    id: 'item-mudpie', category_id: 'cat-desserts', name: 'Chocolate Mud Pie', slug: 'chocolate-mud-pie',
    description: 'A dense, warm chocolate slice with a molten centre and vanilla cream.',
    price: 240, image_url: '/images/dessert.jpg', is_veg: true, is_available: true, is_featured: true, is_placeholder: true, sort_order: 1,
    variants: [{name: 'Slice', price_delta: 0, is_default: true}, {name: 'With ice cream', price_delta: 60}], addons: [],
  },
  {
    id: 'item-brownie', category_id: 'cat-desserts', name: 'Fudge Brownie', slug: 'fudge-brownie',
    description: 'Baked in-house with dark chocolate, walnuts and a crackly top.',
    price: 190, image_url: '/images/brownie.jpg', is_veg: true, is_available: true, is_featured: false, is_placeholder: true, sort_order: 2,
    variants: [{name: 'Plain', price_delta: 0, is_default: true}, {name: 'Brownie sundae', price_delta: 80}], addons: [],
  },
];

export const DEMO_MENU_ITEMS: MenuItem[] = seed.map((item, idx) => ({
  ...item,
  variants: (item.variants ?? [{name: 'Regular', price_delta: 0, is_default: true}]).map((v, i) => ({
    id: `variant-${idx}-${i}`,
    menu_item_id: item.id,
    name: v.name,
    price_delta: v.price_delta,
    is_default: Boolean(v.is_default),
  })),
  addons: (item.addons ?? []).map((a, i) => ({
    id: `addon-${idx}-${i}`,
    menu_item_id: item.id,
    name: a.name,
    price: a.price,
    is_active: true,
  })),
}));

export const DEMO_GALLERY: GalleryMedia[] = [
  {id: 'g1', title: 'The morning pour', caption: 'A quiet moment before the first order.', media_type: 'image', url: '/images/barista.jpg', thumbnail_url: null, category: 'Coffee', sort_order: 1, is_featured: true, is_published: true, is_placeholder: true},
  {id: 'g2', title: 'A seat by the window', caption: 'Slow afternoons at the café.', media_type: 'image', url: '/images/cafe-window.jpg', thumbnail_url: null, category: 'Interior', sort_order: 2, is_featured: true, is_published: true, is_placeholder: true},
  {id: 'g3', title: 'Latte art', caption: 'Milk, coffee and a steady hand.', media_type: 'image', url: '/images/latte-art.jpg', thumbnail_url: null, category: 'Coffee', sort_order: 3, is_featured: true, is_published: true, is_placeholder: true},
  {id: 'g4', title: 'Something to share', caption: 'Toasted, grilled and made to order.', media_type: 'image', url: '/images/sandwich.jpg', thumbnail_url: null, category: 'Food', sort_order: 4, is_featured: true, is_published: true, is_placeholder: true},
  {id: 'g5', title: 'Café counter', caption: 'Where every cup begins.', media_type: 'image', url: '/images/cafe-counter.jpg', thumbnail_url: null, category: 'Interior', sort_order: 5, is_featured: false, is_published: true, is_placeholder: true},
  {id: 'g6', title: 'Catch up over coffee', caption: 'Good coffee. Better connections.', media_type: 'image', url: '/images/friends-cafe.jpg', thumbnail_url: null, category: 'Atmosphere', sort_order: 6, is_featured: false, is_published: true, is_placeholder: true},
  {id: 'g7', title: 'Flaky and golden', caption: 'Fresh pastries for the table.', media_type: 'image', url: '/images/croissant.jpg', thumbnail_url: null, category: 'Food', sort_order: 7, is_featured: false, is_published: true, is_placeholder: true},
  {id: 'g8', title: 'Roasted notes', caption: 'The start of every good cup.', media_type: 'image', url: '/images/coffee-beans.jpg', thumbnail_url: null, category: 'Coffee', sort_order: 8, is_featured: false, is_published: true, is_placeholder: true},
];

export const DEMO_WEBSITE_CONTENT: WebsiteContent = {
  hero: {
    kicker: 'Borivali West · Mumbai',
    headline: 'GOOD COFFEE. BETTER CONNECTIONS.',
    subheadline: 'Your everyday coffee destination in the heart of IC Colony.',
    description:
      'A neighbourhood café for slow mornings, busy catch-ups and everything in between. Freshly brewed coffee, comforting plates and a seat that feels like yours.',
  },
  about: {
    heading: 'A neighbourhood café, built around the daily ritual.',
    story:
      'The Coffee Bean is an independent café on IC Colony Road in Borivali West. We are a fully vegetarian café, created for the everyday pause: a properly made coffee, a warm plate and a table where conversations can run long.',
    philosophy:
      'We believe a café should feel local. Our approach is simple — make each cup with care, keep the welcome warm and give the neighbourhood a place to return to.',
    coffee:
      'From a classic cappuccino to a slow-brewed filter cup, every drink is made to order. Come for the espresso; stay for the extra ten minutes.',
  },
  social: {
    instagram_url: VERIFIED_BUSINESS.instagramUrl,
    handle: VERIFIED_BUSINESS.instagramHandle,
    posts: [
      'https://www.instagram.com/reel/DhSzOJ7h7DI/',
      'https://www.instagram.com/reel/DgzAYrril5E/',
      'https://www.instagram.com/reel/Dg93ewfh1a_/',
    ],
  },
  testimonials: [],
};

export const PLACEHOLDER_NOTICE =
  'Sample menu and photography are placeholders. The café owner can replace them from the staff dashboard.';

export const PLACEHOLDER_MEDIA_LABELS: Record<string, string> = {
  '/images/hero-cafe.jpg': 'Placeholder image (AI-generated)',
  '/images/spread.jpg': 'Placeholder image (AI-generated)',
  '/images/latte-art.jpg': 'Placeholder image (Unsplash)',
  '/images/coffee-cup.jpg': 'Placeholder image (Unsplash)',
  '/images/iced-coffee.jpg': 'Placeholder image (Unsplash)',
  '/images/sandwich.jpg': 'Placeholder image (Unsplash)',
  '/images/croissant.jpg': 'Placeholder image (Unsplash)',
  '/images/dessert.jpg': 'Placeholder image (Unsplash)',
  '/images/barista.jpg': 'Placeholder image (Unsplash)',
  '/images/cafe-window.jpg': 'Placeholder image (Unsplash)',
  '/images/coffee-beans.jpg': 'Placeholder image (Unsplash)',
  '/images/cafe-counter.jpg': 'Placeholder image (Unsplash)',
  '/images/friends-cafe.jpg': 'Placeholder image (Unsplash)',
  '/images/tea.jpg': 'Placeholder image (Unsplash)',
  '/images/brownie.jpg': 'Placeholder image (Unsplash)',
  '/images/fries.jpg': 'Placeholder image (Unsplash)',
  '/images/milkshake.jpg': 'Placeholder image (Unsplash)',
};
