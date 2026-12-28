'use server';

import {revalidatePath} from 'next/cache';
import {z} from 'zod';
import {createClient} from '@/lib/supabase/server';
import {inventoryItemSchema} from '@/lib/validation';
import {fail, requireActionSession, writeAudit} from './helpers';
import type {ActionResult, MovementType} from '@/lib/types';

function refreshInventory() {
  revalidatePath('/owner/inventory');
  revalidatePath('/manager/inventory');
  revalidatePath('/owner/dashboard');
  revalidatePath('/manager/dashboard');
  revalidatePath('/owner/menu');
  revalidatePath('/manager/menu');
}

export async function saveInventoryItemAction(input: unknown): Promise<ActionResult> {
  const check = await requireActionSession(['owner', 'manager']);
  if (!check.ok) return {ok: false, error: check.error};
  const parsed = inventoryItemSchema.safeParse(input);
  if (!parsed.success) return {ok: false, error: parsed.error.issues[0]?.message ?? 'Check the item details.'};
  const v = parsed.data;
  const id = (input as {id?: string})?.id;
  try {
    const supabase = await createClient();
    const {session} = check;
    let itemId = id ?? null;
    if (itemId) {
      const {error} = await supabase
        .from('inventory_items')
        .update({
          name: v.name,
          category: v.category,
          unit: v.unit,
          low_stock_threshold: v.low_stock_threshold,
        })
        .eq('id', itemId);
      if (error) return {ok: false, error: error.message};
    } else {
      const {data, error} = await supabase
        .from('inventory_items')
        .insert({
          branch_id: session.profile.branch_id,
          name: v.name,
          category: v.category,
          unit: v.unit,
          low_stock_threshold: v.low_stock_threshold,
          current_stock: 0,
        })
        .select('id')
        .single();
      if (error) {
        if (error.code === '23505') return {ok: false, error: 'An inventory item with that name already exists.'};
        return {ok: false, error: error.message};
      }
      itemId = data.id as string;
    }
    await writeAudit(supabase, session, id ? 'inventory.item_updated' : 'inventory.item_created', 'inventory_item', itemId, {name: v.name});
    refreshInventory();
    return {ok: true, message: 'Inventory item saved.', data: {id: itemId}};
  } catch (err) {
    return fail(err);
  }
}

const movementSchema = z.object({
  item_id: z.string().uuid(),
  movement_type: z.enum(['addition', 'deduction', 'waste']),
  quantity: z.coerce.number().positive('Quantity must be greater than zero'),
  note: z.string().trim().max(300).optional(),
});

export async function adjustStockAction(input: unknown): Promise<ActionResult> {
  const check = await requireActionSession(['owner', 'manager']);
  if (!check.ok) return {ok: false, error: check.error};
  const parsed = movementSchema.safeParse(input);
  if (!parsed.success) return {ok: false, error: parsed.error.issues[0]?.message ?? 'Check the stock details.'};
  try {
    const supabase = await createClient();
    const {data, error} = await supabase.rpc('restock_inventory', {
      p_item_id: parsed.data.item_id,
      p_movement_type: parsed.data.movement_type as MovementType,
      p_quantity: parsed.data.quantity,
      p_note: parsed.data.note || null,
    });
    if (error) return {ok: false, error: error.message};
    refreshInventory();
    return {ok: true, message: 'Stock updated.', data};
  } catch (err) {
    return fail(err);
  }
}

export async function deleteInventoryItemAction(id: string): Promise<ActionResult> {
  const check = await requireActionSession(['owner']);
  if (!check.ok) return {ok: false, error: check.error};
  try {
    const supabase = await createClient();
    const {error} = await supabase.from('inventory_items').delete().eq('id', id);
    if (error) return {ok: false, error: error.message};
    await writeAudit(supabase, check.session, 'inventory.item_deleted', 'inventory_item', id);
    refreshInventory();
    return {ok: true, message: 'Inventory item deleted.'};
  } catch (err) {
    return fail(err);
  }
}
