import type {MetadataRoute} from 'next';
import {SITE_URL} from '@/lib/supabase/config';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const routes: Array<{path: string; priority: number; freq: 'daily' | 'weekly' | 'monthly'}> = [
    {path: '', priority: 1, freq: 'weekly'},
    {path: '/menu', priority: 0.9, freq: 'daily'},
    {path: '/about', priority: 0.7, freq: 'monthly'},
    {path: '/gallery', priority: 0.7, freq: 'weekly'},
    {path: '/reserve', priority: 0.8, freq: 'monthly'},
    {path: '/contact', priority: 0.8, freq: 'monthly'},
  ];
  return routes.map((r) => ({
    url: `${SITE_URL}${r.path}`,
    lastModified: now,
    changeFrequency: r.freq,
    priority: r.priority,
  }));
}
