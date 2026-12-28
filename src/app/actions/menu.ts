'use server';

import {revalidatePath} from 'next/cache';
import {z} from 'zod';
import {createClient} from '@/lib/supabase/server';
import {menuItemSchema} from '@/lib/validation';
import {slugify} from '@/lib/utils';
import {fail, requireActionSession, writeAudit} from './helpers';
import type {ActionResult} from '@/lib/types';

function refreshMenu() {
  revalidatePath('/menu');
  revalidatePath('/');
  revalidatePath('/owner/menu');
  revalidatePath('/manager/menu');
  revalidatePath('/cashier/pos');
  revalidatePath('/waiter/orders');
}

export async function saveMenuItemAction(input: unknown): Promise<ActionResult> {
  const check = await requireActionSession(['owner', 'manager']);
  if (!check.ok) return {ok: false, error: check.error};
  const parsed = menuItemSchema.safeParse(input);
  if (!parsed.success) return {ok: false, error: parsed.error.issues[0]?.message ?? 'Check the menu item.'};
  const v = parsed.data;

  try {
    const supabase = await createClient();
    const {session} = check;

    let itemId = v.id ?? null;
    if (itemId) {
      const {error} = await supabase
        .from('menu_items')
        .update({
          name: v.name,
          category_id: v.category_id,
          description: v.description || null,
          price: v.price,
          image_url: v.image_url || null,
          is_veg: v.is_veg,
          is_available: v.is_available,
          is_featured: v.is_featured,
          is_placeholder: v.is_placeholder,
          inventory_item_id: v.inventory_item_id || null,
          inventory_per_unit: v.inventory_per_unit ?? 0,
        })
        .eq('id', itemId);
      if (error) return {ok: false, error: error.message};
    } else {
      let slug = slugify(v.name) || `item-${Date.now()}`;
      const {data: existing} = await supabase
        .from('menu_items')
        .select('id')
        .eq('branch_id', session.profile.branch_id)
        .eq('slug', slug)
        .maybeSingle();
      if (existing) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;

      const {data, error} = await supabase
        .from('menu_items')
        .insert({
          branch_id: session.profile.branch_id,
          category_id: v.category_id,
          name: v.name,
          slug,
          description: v.description || null,
          price: v.price,
          image_url: v.image_url || null,
          is_veg: v.is_veg,
          is_available: v.is_available,
          is_featured: v.is_featured,
          is_placeholder: v.is_placeholder,
          inventory_item_id: v.inventory_item_id || null,
          inventory_per_unit: v.inventory_per_unit ?? 0,
        })
        .select('id')
        .single();
      if (error) return {ok: false, error: error.message};
      itemId = data.id as string;
    }

    if (!itemId) return {ok: false, error: 'Could not save the menu item.'};

    // Variants and add-ons are replaced as a set when supplied.
    if (v.variants !== undefined) {
      const {error: delErr} = await supabase.from('menu_variants').delete().eq('menu_item_id', itemId);
      if (delErr) return {ok: false, error: delErr.message};
      const variants = v.variants.length
        ? v.variants
        : [{name: 'Regular', price_delta: 0, is_default: true}];
      const rows = variants.map((variant, index) => ({
        menu_item_id: itemId,
        name: variant.name,
        price_delta: variant.price_delta,
        is_default: index === 0 ? true : Boolean(variant.is_default) && !variants.slice(0, index).some((x) => x.is_default),
      }));
      // Guarantee exactly one default.
      const defaultIndex = rows.findIndex((r) => r.is_default);
      rows.forEach((r, i) => {
        r.is_default = i === (defaultIndex >= 0 ? defaultIndex : 0);
      });
      const {error: varErr} = await supabase.from('menu_variants').insert(rows);
      if (varErr) return {ok: false, error: varErr.message};
    }

    if (v.addons !== undefined) {
      const {error: delErr} = await supabase.from('menu_addons').delete().eq('menu_item_id', itemId);
      if (delErr) return {ok: false, error: delErr.message};
      if (v.addons.length) {
        const {error: addErr} = await supabase.from('menu_addons').insert(
          v.addons.map((a) => ({menu_item_id: itemId, name: a.name, price: a.price, is_active: true})),
        );
        if (addErr) return {ok: false, error: addErr.message};
      }
    }

    await writeAudit(supabase, session, v.id ? 'menu.item_updated' : 'menu.item_created', 'menu_item', itemId, {
      name: v.name,
      price: v.price,
      is_available: v.is_available,
    });
    refreshMenu();
    return {ok: true, message: 'Menu item saved.', data: {id: itemId}};
  } catch (err) {
    console.error('saveMenuItemAction failed', err);
    return fail(err);
  }
}

export async function toggleMenuItemAction(id: string, isAvailable: boolean, field: 'is_available' | 'is_featured' = 'is_available'): Promise<ActionResult> {
  const check = await requireActionSession(['owner', 'manager']);
  if (!check.ok) return {ok: false, error: check.error};
  try {
    const supabase = await createClient();
    const {error} = await supabase
      .from('menu_items')
      .update({[field]: isAvailable})
      .eq('id', id);
    if (error) return {ok: false, error: error.message};
    await writeAudit(supabase, check.session, 'menu.availability_changed', 'menu_item', id, {[field]: isAvailable});
    refreshMenu();
    return {ok: true};
  } catch (err) {
    return fail(err);
  }
}

export async function deleteMenuItemAction(id: string): Promise<ActionResult> {
  const check = await requireActionSession(['owner', 'manager']);
  if (!check.ok) return {ok: false, error: check.error};
  try {
    const supabase = await createClient();
    const {data: item} = await supabase.from('menu_items').select('name').eq('id', id).maybeSingle();
    const {error} = await supabase.from('menu_items').delete().eq('id', id);
    if (error) return {ok: false, error: error.message};
    await writeAudit(supabase, check.session, 'menu.item_deleted', 'menu_item', id, {name: item?.name});
    refreshMenu();
    return {ok: true, message: 'Menu item deleted.'};
  } catch (err) {
    return fail(err);
  }
}

const categorySchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, 'Category name is required').max(60),
  description: z.string().trim().max(300).optional(),
  is_active: z.boolean(),
});

export async function saveCategoryAction(input: unknown): Promise<ActionResult> {
  const check = await requireActionSession(['owner', 'manager']);
  if (!check.ok) return {ok: false, error: check.error};
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return {ok: false, error: parsed.error.issues[0]?.message ?? 'Check the category.'};
  const v = parsed.data;
  try {
    const supabase = await createClient();
    const {session} = check;
    let categoryId = v.id ?? null;

    if (categoryId) {
      const {error} = await supabase
        .from('menu_categories')
        .update({name: v.name, description: v.description || null, is_active: v.is_active})
        .eq('id', categoryId);
      if (error) return {ok: false, error: error.message};
    } else {
      const {data: maxRow} = await supabase
        .from('menu_categories')
        .select('sort_order')
        .order('sort_order', {ascending: false})
        .limit(1)
        .maybeSingle();
      let slug = slugify(v.name) || `category-${Date.now()}`;
      const {data: existing} = await supabase
        .from('menu_categories')
        .select('id')
        .eq('branch_id', session.profile.branch_id)
        .eq('slug', slug)
        .maybeSingle();
      if (existing) slug = `${slug}-${Math.random().toString(36).slice(2, 5)}`;
      const {data, error} = await supabase
        .from('menu_categories')
        .insert({
          branch_id: session.profile.branch_id,
          name: v.name,
          slug,
          description: v.description || null,
          is_active: v.is_active,
          sort_order: Number(maxRow?.sort_order ?? 0) + 1,
        })
        .select('id')
        .single();
      if (error) return {ok: false, error: error.message};
      categoryId = data.id as string;
    }
    await writeAudit(supabase, session, v.id ? 'menu.category_updated' : 'menu.category_created', 'menu_category', categoryId, {name: v.name});
    refreshMenu();
    return {ok: true, message: 'Category saved.'};
  } catch (err) {
    return fail(err);
  }
}

export async function deleteCategoryAction(id: string): Promise<ActionResult> {
  const check = await requireActionSession(['owner', 'manager']);
  if (!check.ok) return {ok: false, error: check.error};
  try {
    const supabase = await createClient();
    const {count} = await supabase.from('menu_items').select('id', {count: 'exact', head: true}).eq('category_id', id);
    if ((count ?? 0) > 0) {
      return {ok: false, error: 'Move or delete the items in this category first, or mark the category inactive.'};
    }
    const {error} = await supabase.from('menu_categories').delete().eq('id', id);
    if (error) return {ok: false, error: error.message};
    await writeAudit(supabase, check.session, 'menu.category_deleted', 'menu_category', id);
    refreshMenu();
    return {ok: true, message: 'Category deleted.'};
  } catch (err) {
    return fail(err);
  }
}
