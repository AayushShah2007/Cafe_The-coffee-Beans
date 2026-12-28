'use client';

import {useMemo, useRef, useState} from 'react';
import {useRouter} from 'next/navigation';
import {ArrowDown, ArrowUp, Film, Image as ImageIcon, Pencil, Plus, Star, Trash2, Upload} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import type {WorkspaceData} from '@/lib/staff-types';
import type {GalleryMedia, Profile} from '@/lib/types';
import {GALLERY_CATEGORIES} from '@/lib/constants';
import {uploadFileToBucket} from '@/lib/upload';
import {addGalleryMediaAction, deleteGalleryMediaAction, reorderGalleryAction, updateGalleryMediaAction} from '@/app/actions/gallery';
import {EmptyState, MetricCard} from './ui';

interface MediaForm {
  id?: string;
  title: string;
  caption: string;
  media_type: 'image' | 'video';
  url: string;
  thumbnail_url: string;
  category: string;
  is_featured: boolean;
  is_published: boolean;
  is_placeholder: boolean;
}

const CATEGORY_OPTIONS = GALLERY_CATEGORIES.map((c) => ({value: c, label: c}));

export function GalleryView({profile, data}: {profile: Profile; data: WorkspaceData}) {
  const router = useRouter();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const thumbRef = useRef<HTMLInputElement | null>(null);
  const [form, setForm] = useState<MediaForm | null>(null);
  const [uploading, setUploading] = useState<'media' | 'thumb' | null>(null);
  const [busy, setBusy] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);

  const items = useMemo(() => [...data.gallery].sort((a, b) => a.sort_order - b.sort_order), [data.gallery]);
  const stats = useMemo(
    () => ({
      total: items.length,
      published: items.filter((i) => i.is_published).length,
      featured: items.filter((i) => i.is_featured).length,
      placeholders: items.filter((i) => i.is_placeholder).length,
      videos: items.filter((i) => i.media_type === 'video').length,
    }),
    [items],
  );

  function openAdd() {
    setForm({
      title: '',
      caption: '',
      media_type: 'image',
      url: '',
      thumbnail_url: '',
      category: GALLERY_CATEGORIES[0],
      is_featured: false,
      is_published: true,
      is_placeholder: false,
    });
  }

  function openEdit(item: GalleryMedia) {
    setForm({
      id: item.id,
      title: item.title,
      caption: item.caption ?? '',
      media_type: item.media_type,
      url: item.url,
      thumbnail_url: item.thumbnail_url ?? '',
      category: item.category,
      is_featured: item.is_featured,
      is_published: item.is_published,
      is_placeholder: item.is_placeholder,
    });
  }

  async function upload(file: File | null, kind: 'media' | 'thumb') {
    if (!file || !form) return;
    setUploading(kind);
    const result = await uploadFileToBucket('gallery', file, profile.branch_id);
    setUploading(null);
    if (result.error || !result.publicUrl) {
      toast({body: result.error ?? 'Upload failed. Check the gallery bucket and your owner role.', type: 'error'});
      return;
    }
    if (kind === 'media') {
      const isVideo = file.type.startsWith('video/');
      setForm({...form, url: result.publicUrl, media_type: isVideo ? 'video' : 'image', title: form.title || file.name.replace(/\.[^.]+$/, '').slice(0, 80)});
    } else {
      setForm({...form, thumbnail_url: result.publicUrl});
    }
    toast({body: kind === 'media' ? 'Media uploaded to the gallery bucket.' : 'Thumbnail uploaded.', type: 'info'});
  }

  async function save() {
    if (!form) return;
    setBusy(true);
    if (form.id) {
      const result = await updateGalleryMediaAction({
        id: form.id,
        title: form.title.trim(),
        caption: form.caption.trim() || null,
        category: form.category,
        thumbnail_url: form.thumbnail_url.trim() || null,
        is_featured: form.is_featured,
        is_published: form.is_published,
        is_placeholder: form.is_placeholder,
      });
      setBusy(false);
      if (!result.ok) {
        toast({body: result.error ?? 'Could not update the media.', type: 'error'});
        return;
      }
      toast({body: result.message ?? 'Gallery item updated.', type: 'info'});
    } else {
      const result = await addGalleryMediaAction({
        title: form.title.trim(),
        caption: form.caption.trim() || undefined,
        media_type: form.media_type,
        url: form.url.trim(),
        thumbnail_url: form.thumbnail_url.trim() || '',
        category: form.category,
        is_featured: form.is_featured,
        is_published: form.is_published,
        is_placeholder: form.is_placeholder,
      });
      setBusy(false);
      if (!result.ok) {
        toast({body: result.error ?? 'Could not add the media.', type: 'error'});
        return;
      }
      toast({body: result.message ?? 'Media added to the gallery.', type: 'info'});
    }
    setForm(null);
    router.refresh();
  }

  async function remove(item: GalleryMedia) {
    if (!window.confirm(`Delete "${item.title}" from the gallery? Uploaded files are removed from storage too.`)) return;
    setBusy(true);
    const result = await deleteGalleryMediaAction(item.id);
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not delete the media.', type: 'error'});
      return;
    }
    toast({body: result.message ?? 'Gallery item deleted.', type: 'info'});
    router.refresh();
  }

  async function toggle(item: GalleryMedia, field: 'is_published' | 'is_featured' | 'is_placeholder') {
    setBusy(true);
    const next = !item[field];
    const result = await updateGalleryMediaAction({id: item.id, [field]: next});
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not update the media.', type: 'error'});
      return;
    }
    router.refresh();
  }

  async function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const ordered = items.map((i) => i.id);
    const [moving] = ordered.splice(index, 1);
    ordered.splice(target, 0, moving);
    setSavingOrder(true);
    const result = await reorderGalleryAction(ordered);
    setSavingOrder(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not reorder the gallery.', type: 'error'});
      return;
    }
    toast({body: 'Gallery order saved.', type: 'info'});
    router.refresh();
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="eyebrow">Media library</span>
          <h1>Gallery management</h1>
          <p>Upload café photos or reels, replace placeholder media, set a featured image, add captions and control the order shown on the public gallery.</p>
        </div>
        <div className="page-actions">
          <Button label="Add media" variant="primary" icon={<Plus size={15} />} onClick={openAdd} />
        </div>
      </div>

      <div className="metric-grid">
        <MetricCard label="Gallery items" value={stats.total} sub={`${stats.videos} video${stats.videos === 1 ? '' : 's'} · ${stats.total - stats.videos} photos`} icon={<ImageIcon size={13} />} />
        <MetricCard label="Published" value={stats.published} sub="Visible on the public gallery" tone="orange" />
        <MetricCard label="Featured" value={stats.featured} sub="Highlighted on the homepage" tone="dark" icon={<Star size={13} />} />
        <MetricCard label="Placeholder items" value={stats.placeholders} sub="Replace with real café media" />
      </div>

      <div className="panel section-gap">
        <div className="panel-head">
          <div>
            <h2>Media order &amp; captions</h2>
            <p>Use the arrows to change the order. The first featured images are shown on the homepage and gallery.</p>
          </div>
          {savingOrder ? <span className="pill pill-neutral">Saving order…</span> : null}
        </div>

        {!items.length ? (
          <EmptyState
            title="No gallery media yet"
            description="Upload the first photo or reel. Files are stored in the public gallery bucket, and only the owner can upload, change or delete them."
            figure="drawer"
            action={<Button label="Add first media" variant="primary" icon={<Plus size={15} />} onClick={openAdd} />}
          />
        ) : (
          <div className="list-rows">
            {items.map((item, index) => (
              <div className="list-row" key={item.id} style={{alignItems: 'center', flexWrap: 'wrap', gap: 12, paddingBlock: 14, opacity: item.is_published ? 1 : 0.62}}>
                <div className="media-admin-row" style={{flex: 1, minWidth: 250}}>
                  {item.media_type === 'image' ? (
                    <img className="thumb-sm" src={item.thumbnail_url || item.url} alt="" loading="lazy" style={{width: 64, height: 64}} />
                  ) : (
                    <span style={{width: 64, height: 64, borderRadius: 7, background: '#191919', color: 'var(--cb-orange)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden'}}>
                      {item.thumbnail_url ? (
                        <img src={item.thumbnail_url} alt="" style={{width: '100%', height: '100%', objectFit: 'cover'}} />
                      ) : (
                        <Film size={22} />
                      )}
                    </span>
                  )}
                  <div className="grow">
                    <strong>
                      {String(index + 1).padStart(2, '0')} · {item.title}
                    </strong>
                    <small>
                      {item.category} · {item.media_type === 'video' ? 'Video / reel' : 'Photo'}
                      {item.caption ? ` · ${item.caption}` : ''}
                    </small>
                    <div className="flex gap-2 flex-wrap" style={{marginTop: 6}}>
                      {item.is_published ? <span className="pill pill-green">Published</span> : <span className="pill pill-neutral">Hidden</span>}
                      {item.is_featured ? <span className="pill pill-orange">Featured</span> : null}
                      {item.is_placeholder ? <span className="pill pill-warning">Placeholder</span> : null}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <div className="reorder-btns">
                    <Button label="Move up" variant="ghost" size="sm" isIconOnly icon={<ArrowUp size={15} />} isDisabled={index === 0 || savingOrder} onClick={() => move(index, -1)} />
                    <Button label="Move down" variant="ghost" size="sm" isIconOnly icon={<ArrowDown size={15} />} isDisabled={index === items.length - 1 || savingOrder} onClick={() => move(index, 1)} />
                  </div>
                  <Button
                    label={item.is_featured ? 'Unfeature' : 'Feature'}
                    variant="secondary"
                    size="sm"
                    icon={<Star size={13} />}
                    isDisabled={busy}
                    onClick={() => toggle(item, 'is_featured')}
                  />
                  <Button
                    label={item.is_published ? 'Hide' : 'Publish'}
                    variant="secondary"
                    size="sm"
                    isDisabled={busy}
                    onClick={() => toggle(item, 'is_published')}
                  />
                  <Button label="Edit" variant="secondary" size="sm" icon={<Pencil size={13} />} onClick={() => openEdit(item)} />
                  <Button label="Delete" variant="ghost" size="sm" icon={<Trash2 size={13} />} isDisabled={busy} onClick={() => remove(item)} />
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="panel-foot">
          Seeded gallery images are licensed placeholders. Replace them with photographs belonging to The Coffee Bean, Borivali West before launch, then turn off “Placeholder content”.
        </div>
      </div>

      {form ? (
        <Dialog
          isOpen
          onOpenChange={(open) => {
            if (!open) setForm(null);
          }}
          width={600}
          padding={0}
          maxHeight="94dvh"
        >
          <div className="staff-modal">
            <h2>{form.id ? 'Edit gallery item' : 'Add gallery media'}</h2>
            <p className="modal-sub">JPG, PNG, WebP or AVIF up to 50 MB for photos; MP4 or WebM up to 50 MB for reels.</p>

            {!form.id ? (
              <>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm"
                  style={{display: 'none'}}
                  onChange={(e) => upload(e.target.files?.[0] ?? null, 'media')}
                />
                <div className="flex gap-2 flex-wrap items-center" style={{marginBottom: 10}}>
                  <Button
                    label={uploading === 'media' ? 'Uploading…' : form.url ? 'Replace uploaded file' : 'Upload photo or video'}
                    variant="primary"
                    icon={<Upload size={15} />}
                    isDisabled={uploading !== null}
                    onClick={() => fileRef.current?.click()}
                  />
                  <span style={{fontSize: 12, color: 'var(--cb-muted)'}}>or paste a media URL below</span>
                </div>
              </>
            ) : null}

            <div className="form-grid">
              <TextInput label="Title" value={form.title} onChange={(v) => setForm({...form, title: v.slice(0, 120)})} placeholder="Evening at the bar, Signature latte…" isRequired width="100%" />
              <Selector
                label="Category"
                value={form.category}
                onChange={(v) => setForm({...form, category: v ?? GALLERY_CATEGORIES[0]})}
                options={CATEGORY_OPTIONS}
                width="100%"
              />
            </div>

            <div style={{marginTop: 12}}>
              <TextInput
                label="Media URL"
                value={form.url}
                onChange={(v) => setForm({...form, url: v.slice(0, 1000)})}
                placeholder="Upload a file above or paste https://…"
                isDisabled={Boolean(form.id)}
                description={form.id ? 'Replace a file by deleting this item and adding it again.' : undefined}
                isRequired
                width="100%"
              />
            </div>

            {form.media_type === 'video' ? (
              <div style={{marginTop: 12}}>
                <input ref={thumbRef} type="file" accept="image/jpeg,image/png,image/webp" style={{display: 'none'}} onChange={(e) => upload(e.target.files?.[0] ?? null, 'thumb')} />
                <div className="flex gap-2 flex-wrap items-center" style={{marginBottom: 8}}>
                  <Button
                    label={uploading === 'thumb' ? 'Uploading…' : form.thumbnail_url ? 'Replace thumbnail' : 'Upload poster image'}
                    variant="secondary"
                    size="sm"
                    icon={<Upload size={14} />}
                    isDisabled={uploading !== null}
                    onClick={() => thumbRef.current?.click()}
                  />
                  <span style={{fontSize: 12, color: 'var(--cb-muted)'}}>Recommended 16:9 poster for the reel.</span>
                </div>
                <TextInput
                  label="Video thumbnail URL (optional)"
                  value={form.thumbnail_url}
                  onChange={(v) => setForm({...form, thumbnail_url: v.slice(0, 1000)})}
                  placeholder="https://…"
                  width="100%"
                />
              </div>
            ) : (
              <div style={{marginTop: 12}}>
                <TextInput
                  label="Thumbnail override URL (optional)"
                  value={form.thumbnail_url}
                  onChange={(v) => setForm({...form, thumbnail_url: v.slice(0, 1000)})}
                  placeholder="Leave blank to use the photo itself"
                  width="100%"
                />
              </div>
            )}

            <div style={{marginTop: 12}}>
              <TextArea label="Caption (optional)" value={form.caption} onChange={(v) => setForm({...form, caption: v.slice(0, 300)})} rows={2} placeholder="A short caption shown with the image." width="100%" />
            </div>

            <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginTop: 14}}>
              <Switch label="Published on website" value={form.is_published} onChange={(v) => setForm({...form, is_published: v})} />
              <Switch label="Featured" value={form.is_featured} onChange={(v) => setForm({...form, is_featured: v})} />
              <Switch label="Placeholder media" value={form.is_placeholder} onChange={(v) => setForm({...form, is_placeholder: v})} />
            </div>

            {!form.id && form.url ? (
              <div style={{marginTop: 14}}>
                <div className="card-label">Preview</div>
                {form.media_type === 'video' ? (
                  <video src={form.url} controls muted playsInline poster={form.thumbnail_url || undefined} style={{width: '100%', maxHeight: 240, borderRadius: 8, background: '#111'}} />
                ) : (
                  <img src={form.url} alt="Selected gallery preview" style={{width: '100%', maxHeight: 240, objectFit: 'cover', borderRadius: 8}} />
                )}
              </div>
            ) : null}

            <div className="modal-footer">
              <Button label="Cancel" variant="secondary" onClick={() => setForm(null)} />
              <Button
                label={busy ? 'Saving…' : form.id ? 'Save changes' : 'Add to gallery'}
                variant="primary"
                isDisabled={busy || uploading !== null || !form.title.trim() || !form.url.trim()}
                onClick={save}
              />
            </div>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
