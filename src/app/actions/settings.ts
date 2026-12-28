'use server';

import {revalidatePath} from 'next/cache';
import {z} from 'zod';
import {createClient} from '@/lib/supabase/server';
import {settingsSchema} from '@/lib/validation';
import {fail, requireActionSession, writeAudit} from './helpers';
import type {ActionResult} from '@/lib/types';

function refreshPublic() {
  revalidatePath('/');
  revalidatePath('/about');
  revalidatePath('/contact');
  revalidatePath('/gallery');
  revalidatePath('/owner/settings');
  revalidatePath('/owner/website');
  revalidatePath('/owner/dashboard');
}

export async function saveSettingsAction(input: unknown): Promise<ActionResult> {
  const check = await requireActionSession(['owner']);
  if (!check.ok) return {ok: false, error: check.error};
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return {ok: false, error: parsed.error.issues[0]?.message ?? 'Check the business settings.'};
  const v = parsed.data;
  try {
    const supabase = await createClient();
    const {error} = await supabase
      .from('cafe_settings')
      .update({
        business_name: v.business_name,
        tagline: v.tagline || null,
        address: v.address,
        phone: v.phone,
        email: v.email || null,
        instagram_url: v.instagram_url || null,
        map_url: v.map_url || null,
        directions_url: v.directions_url || null,
        tax_percent: v.tax_percent,
        service_charge_percent: v.service_charge_percent,
        invoice_prefix: v.invoice_prefix.toUpperCase(),
        gst_number: v.gst_number || null,
      })
      .eq('branch_id', check.session.profile.branch_id);
    if (error) return {ok: false, error: error.message};
    await writeAudit(supabase, check.session, 'settings.updated', 'cafe_settings', check.session.profile.branch_id, {
      tax_percent: v.tax_percent,
      service_charge_percent: v.service_charge_percent,
      invoice_prefix: v.invoice_prefix.toUpperCase(),
    });
    refreshPublic();
    return {ok: true, message: 'Business settings saved.'};
  } catch (err) {
    return fail(err);
  }
}

const websiteSchema = z.object({
  hero: z.object({
    kicker: z.string().trim().max(100).optional(),
    headline: z.string().trim().min(4, 'Headline is required').max(120),
    subheadline: z.string().trim().max(200).optional(),
    description: z.string().trim().max(600).optional(),
    image_url: z.string().trim().max(500).optional(),
  }),
  about: z.object({
    heading: z.string().trim().max(160).optional(),
    story: z.string().trim().max(900).optional(),
    philosophy: z.string().trim().max(900).optional(),
    coffee: z.string().trim().max(900).optional(),
  }),
  social: z.object({
    instagram_url: z.string().trim().url('Enter a valid Instagram URL').or(z.literal('')),
    handle: z.string().trim().max(60).optional(),
    posts: z
      .array(
        z
          .string()
          .trim()
          .url()
          .refine((u) => /^https:\/\/(www\.)?instagram\.com\/(p|reel|tv)\//.test(u), 'Use official Instagram post or reel URLs'),
      )
      .max(3, 'Up to three posts are embedded'),
  }),
  testimonials: z
    .array(
      z.object({
        quote: z.string().trim().min(4).max(500),
        author: z.string().trim().min(2).max(80),
        source: z.string().trim().max(80).optional(),
      }),
    )
    .max(12),
});

export async function saveWebsiteContentAction(input: unknown): Promise<ActionResult> {
  const check = await requireActionSession(['owner']);
  if (!check.ok) return {ok: false, error: check.error};
  const parsed = websiteSchema.safeParse(input);
  if (!parsed.success) return {ok: false, error: parsed.error.issues[0]?.message ?? 'Check the website content.'};
  try {
    const supabase = await createClient();
    const rows = Object.entries(parsed.data).map(([key, value]) => ({
      branch_id: check.session.profile.branch_id,
      key,
      value,
      updated_by: check.session.userId,
    }));
    const {error} = await supabase.from('website_content').upsert(rows, {onConflict: 'branch_id,key'});
    if (error) return {ok: false, error: error.message};
    await writeAudit(supabase, check.session, 'website.content_updated', 'website_content', check.session.profile.branch_id, {
      sections: Object.keys(parsed.data),
    });
    refreshPublic();
    return {ok: true, message: 'Website content saved and published.'};
  } catch (err) {
    return fail(err);
  }
}
