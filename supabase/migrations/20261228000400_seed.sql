-- THE COFFEE BEAN — single-branch seed
-- Business identity is verified from the supplied Google Maps listing (2026-12-28).
-- Menu, prices, tax rate, table plan and photos are editable placeholders.

insert into public.cafe_settings (
  branch_id, business_name, tagline, address, phone, email, instagram_url, map_url, directions_url,
  latitude, longitude, opening_hours, tax_percent, service_charge_percent, currency, invoice_prefix
) values (
  '00000000-0000-4000-8000-000000000010',
  'The Coffee Bean',
  'Your Everyday Coffee Destination',
  'Shop No. 6, Rishabh Raj Astral, Road No. 3, IC Colony, Borivali West, Mumbai, Maharashtra 400103',
  '+91 93092 17938',
  null,
  'https://www.instagram.com/thecoffeebean_borivali',
  'https://www.google.com/maps/place/The+Coffee+Bean/data=!4m2!3m1!1s0x0:0x5dd58c4fafd9123b',
  'https://www.google.com/maps/dir/?api=1&destination=The+Coffee+Bean%2C+Shop+No+6%2C+Rishabh+Raj+Astral%2C+IC+Colony+Rd%2C+Borivali+West%2C+Mumbai%2C+Maharashtra+400103',
  19.2470706,
  72.84862284,
  '{"Monday":"11:00–00:00","Tuesday":"11:00–00:00","Wednesday":"11:00–00:00","Thursday":"11:00–00:00","Friday":"11:00–00:00","Saturday":"11:00–00:00","Sunday":"11:00–00:00"}'::jsonb,
  5.00,
  0,
  'INR',
  'TCB'
) on conflict (branch_id) do nothing;

-- ---------- expense categories ----------
insert into public.expense_categories (branch_id, name, slug)
select '00000000-0000-4000-8000-000000000010', v.name, v.slug
from (values
  ('Rent', 'rent'), ('Electricity', 'electricity'), ('Gas', 'gas'), ('Ingredients', 'ingredients'),
  ('Supplies', 'supplies'), ('Maintenance', 'maintenance'), ('Staff', 'staff'), ('Miscellaneous', 'miscellaneous')
) as v(name, slug)
on conflict (branch_id, slug) do nothing;

-- ---------- tables (placeholder floor plan) ----------
insert into public.dining_tables (branch_id, label, capacity, zone, sort_order)
select '00000000-0000-4000-8000-000000000010', v.label, v.capacity, v.zone, v.sort_order
from (values
  ('T1', 2, 'Indoor', 1), ('T2', 2, 'Indoor', 2), ('T3', 4, 'Indoor', 3), ('T4', 4, 'Indoor', 4),
  ('T5', 6, 'Indoor', 5), ('T6', 2, 'Window', 6), ('T7', 4, 'Window', 7), ('T8', 4, 'Outdoor', 8),
  ('T9', 2, 'Outdoor', 9), ('T10', 6, 'Family', 10)
) as v(label, capacity, zone, sort_order)
on conflict (branch_id, label) do nothing;

-- ---------- inventory items (opening stock must be entered by the café) ----------
insert into public.inventory_items (branch_id, name, category, unit, current_stock, low_stock_threshold)
select '00000000-0000-4000-8000-000000000010', v.name, v.category, v.unit, 0, v.threshold
from (values
  ('Coffee beans', 'Ingredients', 'kg', 5), ('Milk', 'Ingredients', 'L', 10), ('Sugar', 'Ingredients', 'kg', 3),
  ('Tea leaves', 'Ingredients', 'kg', 1), ('Bread slices', 'Ingredients', 'slices', 20),
  ('Cheese', 'Ingredients', 'kg', 2), ('Paneer', 'Ingredients', 'kg', 2),
  ('Takeaway cups', 'Packaging', 'pcs', 100), ('Cup lids', 'Packaging', 'pcs', 100),
  ('Packaging bags', 'Packaging', 'pcs', 100), ('Paper napkins', 'Supplies', 'packs', 5),
  ('Cleaning supplies', 'Supplies', 'bottles', 2)
) as v(name, category, unit, threshold)
on conflict (branch_id, name) do nothing;

-- ---------- menu categories ----------
insert into public.menu_categories (branch_id, name, slug, description, sort_order)
values
  ('00000000-0000-4000-8000-000000000010', 'Hot Coffee', 'hot-coffee', 'Espresso-led classics, pulled fresh to order.', 1),
  ('00000000-0000-4000-8000-000000000010', 'Cold Coffee', 'cold-coffee', 'Slow-brewed, shaken and poured over ice.', 2),
  ('00000000-0000-4000-8000-000000000010', 'Tea', 'tea', 'Comforting brews for every hour.', 3),
  ('00000000-0000-4000-8000-000000000010', 'Refreshers', 'refreshers', 'Bright, cool and fruit-forward.', 4),
  ('00000000-0000-4000-8000-000000000010', 'Shakes', 'shakes', 'Thick, creamy and made to order.', 5),
  ('00000000-0000-4000-8000-000000000010', 'Sandwiches', 'sandwiches', 'Grilled, toasted and generously filled.', 6),
  ('00000000-0000-4000-8000-000000000010', 'Snacks', 'snacks', 'Easy bites for long conversations.', 7),
  ('00000000-0000-4000-8000-000000000010', 'Desserts', 'desserts', 'Something sweet to finish on.', 8)
on conflict (branch_id, slug) do nothing;

-- ---------- menu items (sample placeholders) ----------
insert into public.menu_items (
  branch_id, category_id, name, slug, description, price, image_url, is_veg, is_available,
  is_featured, is_placeholder, sort_order, inventory_item_id, inventory_per_unit
)
select '00000000-0000-4000-8000-000000000010', c.id, v.name, v.slug, v.description, v.price, v.image_url,
       true, true, v.is_featured, true, v.sort_order,
       (select id from public.inventory_items i where i.branch_id = '00000000-0000-4000-8000-000000000010' and i.name = v.inv_name),
       coalesce(v.inv_qty, 0)
from (values
  ('hot-coffee', 'Classic Cappuccino', 'classic-cappuccino', 'A balanced double shot with steamed milk and a velvet layer of foam.', 180.00, '/images/latte-art.jpg', true, 1, 'Milk', 0.180),
  ('hot-coffee', 'Flat White', 'flat-white', 'Richer and silkier, with a higher coffee-to-milk ratio.', 200.00, '/images/coffee-cup.jpg', false, 2, 'Milk', 0.160),
  ('hot-coffee', 'Slow Brewed Filter Coffee', 'slow-brewed-filter-coffee', 'A clean, aromatic cup brewed in small batches through the day.', 140.00, '/images/coffee-beans.jpg', false, 3, 'Coffee beans', 0.020),
  ('cold-coffee', 'Iced Café Latte', 'iced-cafe-latte', 'Double espresso poured over chilled milk and ice for a smooth, easy finish.', 210.00, '/images/iced-coffee.jpg', true, 1, 'Milk', 0.200),
  ('cold-coffee', 'Creamy Cold Coffee', 'creamy-cold-coffee', 'Thick, frothy and generously blended — the crowd-pleasing classic.', 190.00, '/images/iced-coffee.jpg', false, 2, 'Milk', 0.250),
  ('tea', 'Masala Chai', 'masala-chai', 'Slow-simmered black tea with ginger, cardamom and warm spices.', 110.00, '/images/tea.jpg', false, 1, 'Tea leaves', 0.010),
  ('tea', 'Himalayan Green Tea', 'himalayan-green-tea', 'Light, clean and floral — served as a delicate loose-leaf infusion.', 130.00, '/images/tea.jpg', false, 2, 'Tea leaves', 0.005),
  ('refreshers', 'Citrus Sunrise Cooler', 'citrus-sunrise-cooler', 'Fresh orange and lime shaken with mint, soda and a pinch of black salt.', 170.00, '/images/coffee-cup.jpg', true, 1, null, null),
  ('shakes', 'Cookie Crunch Shake', 'cookie-crunch-shake', 'Chilled milk, vanilla ice cream and crushed chocolate sandwich cookies.', 230.00, '/images/milkshake.jpg', false, 1, 'Milk', 0.200),
  ('sandwiches', 'Tandoori Paneer Melt', 'tandoori-paneer-melt', 'Char-grilled paneer, smoky tandoori mayo and melted cheese on toasted sourdough.', 260.00, '/images/sandwich.jpg', true, 1, 'Bread slices', 2.000),
  ('sandwiches', 'Corn & Cheese Toastie', 'corn-cheese-toastie', 'Sweet corn, creamy cheese and cracked pepper pressed between buttered bread.', 220.00, '/images/sandwich.jpg', false, 2, 'Bread slices', 2.000),
  ('snacks', 'Butter Croissant', 'butter-croissant', 'Flaky, golden and baked until crisp outside, soft and layered inside.', 180.00, '/images/croissant.jpg', true, 1, null, null),
  ('snacks', 'Loaded Peri-Peri Fries', 'loaded-peri-peri-fries', 'Crisp fries tossed in peri-peri, topped with cheese sauce and herbs.', 230.00, '/images/fries.jpg', false, 2, null, null),
  ('desserts', 'Chocolate Mud Pie', 'chocolate-mud-pie', 'A dense, warm chocolate slice with a molten centre and vanilla cream.', 240.00, '/images/dessert.jpg', true, 1, null, null),
  ('desserts', 'Fudge Brownie', 'fudge-brownie', 'Baked in-house with dark chocolate, walnuts and a crackly top.', 190.00, '/images/brownie.jpg', false, 2, null, null)
) as v(cat_slug, name, slug, description, price, image_url, is_featured, sort_order, inv_name, inv_qty)
join public.menu_categories c on c.slug = v.cat_slug and c.branch_id = '00000000-0000-4000-8000-000000000010'
on conflict (branch_id, slug) do nothing;

-- ---------- variants (base price delta) ----------
insert into public.menu_variants (menu_item_id, name, price_delta, is_default)
select m.id, v.name, v.delta, v.is_default
from (values
  ('classic-cappuccino', 'Regular', 0.00, true), ('classic-cappuccino', 'Large', 50.00, false),
  ('flat-white', 'Regular', 0.00, true), ('flat-white', 'Large', 50.00, false),
  ('slow-brewed-filter-coffee', 'Regular', 0.00, true),
  ('iced-cafe-latte', 'Regular', 0.00, true), ('iced-cafe-latte', 'Large', 60.00, false),
  ('creamy-cold-coffee', 'Regular', 0.00, true), ('creamy-cold-coffee', 'Large', 50.00, false),
  ('masala-chai', 'Cutting', 0.00, true), ('masala-chai', 'Full', 30.00, false),
  ('himalayan-green-tea', 'Regular', 0.00, true),
  ('citrus-sunrise-cooler', 'Regular', 0.00, true),
  ('cookie-crunch-shake', 'Regular', 0.00, true), ('cookie-crunch-shake', 'Large', 60.00, false),
  ('tandoori-paneer-melt', 'Classic', 0.00, true), ('tandoori-paneer-melt', 'With fries', 70.00, false),
  ('corn-cheese-toastie', 'Classic', 0.00, true),
  ('butter-croissant', 'Plain', 0.00, true), ('butter-croissant', 'With Nutella', 60.00, false),
  ('loaded-peri-peri-fries', 'Regular', 0.00, true), ('loaded-peri-peri-fries', 'Sharing', 100.00, false),
  ('chocolate-mud-pie', 'Slice', 0.00, true), ('chocolate-mud-pie', 'With ice cream', 60.00, false),
  ('fudge-brownie', 'Plain', 0.00, true), ('fudge-brownie', 'Brownie sundae', 80.00, false)
) as v(item_slug, name, delta, is_default)
join public.menu_items m on m.slug = v.item_slug and m.branch_id = '00000000-0000-4000-8000-000000000010'
on conflict (menu_item_id, name) do nothing;

-- ---------- add-ons ----------
insert into public.menu_addons (menu_item_id, name, price)
select m.id, v.name, v.price
from (values
  ('classic-cappuccino', 'Extra espresso shot', 40.00), ('classic-cappuccino', 'Hazelnut syrup', 30.00),
  ('flat-white', 'Extra espresso shot', 40.00),
  ('iced-cafe-latte', 'Vanilla syrup', 30.00), ('iced-cafe-latte', 'Extra espresso shot', 40.00),
  ('creamy-cold-coffee', 'Chocolate drizzle', 25.00), ('creamy-cold-coffee', 'Ice cream scoop', 50.00),
  ('masala-chai', 'Extra ginger', 15.00),
  ('himalayan-green-tea', 'Honey', 20.00),
  ('citrus-sunrise-cooler', 'Extra mint', 15.00),
  ('cookie-crunch-shake', 'Whipped cream', 30.00), ('cookie-crunch-shake', 'Chocolate drizzle', 25.00),
  ('tandoori-paneer-melt', 'Extra cheese', 40.00), ('tandoori-paneer-melt', 'Jalapeños', 25.00),
  ('corn-cheese-toastie', 'Extra cheese', 40.00),
  ('loaded-peri-peri-fries', 'Cheese dip', 40.00)
) as v(item_slug, name, price)
join public.menu_items m on m.slug = v.item_slug and m.branch_id = '00000000-0000-4000-8000-000000000010'
on conflict (menu_item_id, name) do nothing;

-- ---------- gallery placeholders ----------
insert into public.gallery_media (branch_id, title, caption, media_type, url, category, sort_order, is_featured, is_published, is_placeholder)
values
  ('00000000-0000-4000-8000-000000000010', 'The morning pour', 'A quiet moment before the first order.', 'image', '/images/barista.jpg', 'Coffee', 1, true, true, true),
  ('00000000-0000-4000-8000-000000000010', 'A seat by the window', 'Slow afternoons at the café.', 'image', '/images/cafe-window.jpg', 'Interior', 2, true, true, true),
  ('00000000-0000-4000-8000-000000000010', 'Latte art', 'Milk, coffee and a steady hand.', 'image', '/images/latte-art.jpg', 'Coffee', 3, true, true, true),
  ('00000000-0000-4000-8000-000000000010', 'Something to share', 'Toasted, grilled and made to order.', 'image', '/images/sandwich.jpg', 'Food', 4, true, true, true),
  ('00000000-0000-4000-8000-000000000010', 'Café counter', 'Where every cup begins.', 'image', '/images/cafe-counter.jpg', 'Interior', 5, false, true, true),
  ('00000000-0000-4000-8000-000000000010', 'Catch up over coffee', 'Good coffee. Better connections.', 'image', '/images/friends-cafe.jpg', 'Atmosphere', 6, false, true, true),
  ('00000000-0000-4000-8000-000000000010', 'Flaky and golden', 'Fresh pastries for the table.', 'image', '/images/croissant.jpg', 'Food', 7, false, true, true),
  ('00000000-0000-4000-8000-000000000010', 'Roasted notes', 'The start of every good cup.', 'image', '/images/coffee-beans.jpg', 'Coffee', 8, false, true, true);

-- ---------- editable website content ----------
insert into public.website_content (branch_id, key, value) values
(
  '00000000-0000-4000-8000-000000000010', 'hero',
  '{
    "kicker": "Borivali West · Mumbai",
    "headline": "GOOD COFFEE. BETTER CONNECTIONS.",
    "subheadline": "Your everyday coffee destination in the heart of IC Colony.",
    "description": "A neighbourhood café for slow mornings, busy catch-ups and everything in between. Freshly brewed coffee, comforting plates and a seat that feels like yours."
  }'::jsonb
),
(
  '00000000-0000-4000-8000-000000000010', 'about',
  '{
    "heading": "A neighbourhood café, built around the daily ritual.",
    "story": "The Coffee Bean is an independent café on IC Colony Road in Borivali West. We are a fully vegetarian café, created for the everyday pause: a properly made coffee, a warm plate and a table where conversations can run long.",
    "philosophy": "We believe a café should feel local. Our approach is simple — make each cup with care, keep the welcome warm and give the neighbourhood a place to return to.",
    "coffee": "From a classic cappuccino to a slow-brewed filter cup, every drink is made to order. Come for the espresso; stay for the extra ten minutes."
  }'::jsonb
),
(
  '00000000-0000-4000-8000-000000000010', 'social',
  '{
    "instagram_url": "https://www.instagram.com/thecoffeebean_borivali",
    "handle": "@thecoffeebean_borivali",
    "posts": [
      "https://www.instagram.com/reel/DhSzOJ7h7DI/",
      "https://www.instagram.com/reel/DgzAYrril5E/",
      "https://www.instagram.com/reel/Dg93ewfh1a_/"
    ]
  }'::jsonb
),
(
  '00000000-0000-4000-8000-000000000010', 'testimonials', '[]'::jsonb
)
on conflict (branch_id, key) do nothing;
