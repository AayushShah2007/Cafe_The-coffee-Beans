'use server';

import {revalidatePath} from 'next/cache';
import {z} from 'zod';
import {createClient} from '@/lib/supabase/server';
import {fail, requireActionSession, writeAudit} from './helpers';
import type {ActionResult} from '@/lib/types';

function refreshGallery() {
  revalidatePath('/');
  revalidatePath('/gallery');
  revalidatePath('/about');
  revalidatePath('/owner/gallery');
}

const addSchema = z.object({
  title: z.string().trim().min(2, 'Add a title').max(120),
  caption: z.string().trim().max(300).optional(),
  media_type: z.enum(['image', 'video']),
  url: z.string().trim().url('Media URL is invalid'),
  thumbnail_url: z.string().trim().url().optional().or(z.literal('')),
  category: z.string().trim().min(2).max(40),
  is_featured: z.boolean().optional(),
  is_published: z.boolean().optional(),
  is_placeholder: z.boolean().optional(),
});

export async function addGalleryMediaAction(input: unknown): Promise<ActionResult> {
  const check = await requireActionSession(['owner']);
  if (!check.ok) return {ok: false, error: check.error};
  const parsed = addSchema.safeParse(input);
  if (!parsed.success) return {ok: false, error: parsed.error.issues[0]?.message ?? 'Check the media details.'};
  const v = parsed.data;
  try {
    const supabase = await createClient();
    const {data: maxRow} = await supabase
      .from('gallery_media')
      .select('sort_order')
      .order('sort_order', {ascending: false})
      .limit(1)
      .maybeSingle();
    const {data, error} = await supabase
      .from('gallery_media')
      .insert({
        branch_id: check.session.profile.branch_id,
        title: v.title,
        caption: v.caption || null,
        media_type: v.media_type,
        url: v.url,
        thumbnail_url: v.thumbnail_url || null,
        category: v.category,
        is_featured: Boolean(v.is_featured),
        is_published: v.is_published ?? true,
        is_placeholder: Boolean(v.is_placeholder),
        sort_order: Number(maxRow?.sort_order ?? 0) + 1,
        created_by: check.session.userId,
      })
      .select('id')
      .single();
    if (error) return {ok: false, error: error.message};
    await writeAudit(supabase, check.session, 'gallery.media_added', 'gallery_media', data.id as string, {title: v.title, media_type: v.media_type});
    refreshGallery();
    return {ok: true, message: 'Media added to the gallery.', data: {id: data.id}};
  } catch (err) {
    return fail(err);
  }
}

const updateSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(2).max(120).optional(),
  caption: z.string().trim().max(300).nullable().optional(),
  category: z.string().trim().min(2).max(40).optional(),
  is_featured: z.boolean().optional(),
  is_published: z.boolean().optional(),
  is_placeholder: z.boolean().optional(),
  thumbnail_url: z.string().trim().url().nullable().optional().or(z.literal('')),
});

export async function updateGalleryMediaAction(input: unknown): Promise<ActionResult> {
  const check = await requireActionSession(['owner']);
  if (!check.ok) return {ok: false, error: check.error};
  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) return {ok: false, error: parsed.error.issues[0]?.message ?? 'Check the media details.'};
  const {id, ...patch} = parsed.data;
  const clean = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined));
  if (typeof clean.thumbnail_url === 'string' && clean.thumbnail_url === '') clean.thumbnail_url = null;
  if (Object.keys(clean).length === 0) return {ok: true};
  try {
    const supabase = await createClient();
    const {error} = await supabase.from('gallery_media').update(clean).eq('id', id);
    if (error) return {ok: false, error: error.message};
    await writeAudit(supabase, check.session, 'gallery.media_updated', 'gallery_media', id, clean);
    refreshGallery();
    return {ok: true, message: 'Gallery item updated.'};
  } catch (err) {
    return fail(err);
  }
}

export async function deleteGalleryMediaAction(id: string): Promise<ActionResult> {
  const check = await requireActionSession(['owner']);
  if (!check.ok) return {ok: false, error: check.error};
  try {
    const supabase = await createClient();
    const {data: row} = await supabase.from('gallery_media').select('url, title').eq('id', id).maybeSingle();
    const {error} = await supabase.from('gallery_media').delete().eq('id', id);
    if (error) return {ok: false, error: error.message};
    const marker = '/storage/v1/object/public/gallery/';
    const url = String(row?.url ?? '');
    if (url.includes(marker)) {
      const path = decodeURIComponent(url.split(marker)[1]?.split('?')[0] ?? '');
      if (path) {
        const {error: storageError} = await supabase.storage.from('gallery').remove([path]);
        if (storageError) console.error('Gallery storage cleanup failed', storageError.message);
      }
    }
    await writeAudit(supabase, check.session, 'gallery.media_deleted', 'gallery_media', id, {title: row?.title});
    refreshGallery();
    return {ok: true, message: 'Gallery item deleted.'};
  } catch (err) {
    return fail(err);
  }
}

export async function reorderGalleryAction(orderedIds: string[]): Promise<ActionResult> {
  const check = await requireActionSession(['owner']);
  if (!check.ok) return {ok: false, error: check.error};
  if (!Array.isArray(orderedIds) || orderedIds.some((id) => !z.string().uuid().safeParse(id).success)) {
    return {ok: false, error: 'Invalid gallery order.'};
  }
  try {
    const supabase = await createClient();
    for (let i = 0; i < orderedIds.length; i++) {
      const {error} = await supabase.from('gallery_media').update({sort_order: i + 1}).eq('id', orderedIds[i]);
      if (error) return {ok: false, error: error.message};
    }
    await writeAudit(supabase, check.session, 'gallery.reordered', 'gallery_media', null, {count: orderedIds.length});
    refreshGallery();
    return {ok: true};
  } catch (err) {
    return fail(err);
  }
}
