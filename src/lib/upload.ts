'use client';

import {createClient} from './supabase/client';

export interface UploadResult {
  path?: string;
  publicUrl?: string;
  error?: string;
}

/**
 * Uploads a file straight from the browser to Supabase Storage so large files
 * never pass through a Server Action. Storage RLS still applies (owner for
 * gallery, owner/manager for receipts).
 */
export async function uploadFileToBucket(bucket: 'gallery' | 'receipts', file: File, branchId: string): Promise<UploadResult> {
  const supabase = createClient();
  if (!supabase) return {error: 'Supabase is not configured. Add the environment variables and restart.'};
  const safe = file.name
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(-60) || 'file';
  const path = `${branchId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safe}`;
  const {error} = await supabase.storage.from(bucket).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type || undefined,
  });
  if (error) return {error: error.message};
  if (bucket === 'gallery') {
    const {data} = supabase.storage.from(bucket).getPublicUrl(path);
    return {path, publicUrl: data.publicUrl};
  }
  return {path};
}
