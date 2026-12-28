'use client';

import {useMemo, useState} from 'react';
import {useRouter} from 'next/navigation';
import {BadgeIndianRupee, Building2, Clock, MapPin, Phone, Save, ShieldCheck} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import type {WorkspaceData} from '@/lib/staff-types';
import {VERIFIED_BUSINESS} from '@/lib/constants';
import {saveSettingsAction} from '@/app/actions/settings';

interface SettingsDraft {
  business_name: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  instagram_url: string;
  map_url: string;
  directions_url: string;
  tax_percent: string;
  service_charge_percent: string;
  invoice_prefix: string;
  gst_number: string;
}

function buildDraft(data: WorkspaceData): SettingsDraft {
  const s = data.settings;
  return {
    business_name: s?.business_name ?? VERIFIED_BUSINESS.name,
    tagline: s?.tagline ?? '',
    address: s?.address ?? VERIFIED_BUSINESS.address,
    phone: s?.phone ?? VERIFIED_BUSINESS.phone,
    email: s?.email ?? '',
    instagram_url: s?.instagram_url ?? VERIFIED_BUSINESS.instagramUrl,
    map_url: s?.map_url ?? VERIFIED_BUSINESS.mapsUrl,
    directions_url: s?.directions_url ?? VERIFIED_BUSINESS.directionsUrl,
    tax_percent: String(s?.tax_percent ?? 0),
    service_charge_percent: String(s?.service_charge_percent ?? 0),
    invoice_prefix: s?.invoice_prefix ?? 'TCB',
    gst_number: s?.gst_number ?? '',
  };
}

export function SettingsView({data}: {data: WorkspaceData}) {
  const router = useRouter();
  const toast = useToast();
  const initial = useMemo(() => buildDraft(data), [data]);
  const [draft, setDraft] = useState<SettingsDraft>(initial);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  function update(next: SettingsDraft) {
    setDraft(next);
    setDirty(true);
  }

  async function save() {
    setBusy(true);
    const result = await saveSettingsAction({
      business_name: draft.business_name.trim(),
      tagline: draft.tagline.trim() || undefined,
      address: draft.address.trim(),
      phone: draft.phone.trim(),
      email: draft.email.trim() || '',
      instagram_url: draft.instagram_url.trim(),
      map_url: draft.map_url.trim(),
      directions_url: draft.directions_url.trim(),
      tax_percent: Number(draft.tax_percent),
      service_charge_percent: Number(draft.service_charge_percent),
      invoice_prefix: draft.invoice_prefix.trim().toUpperCase(),
      gst_number: draft.gst_number.trim() || undefined,
    });
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not save the settings.', type: 'error'});
      return;
    }
    toast({body: result.message ?? 'Business settings saved.', type: 'info'});
    setDirty(false);
    router.refresh();
  }

  function reset() {
    setDraft(buildDraft(data));
    setDirty(false);
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="eyebrow">Owner only</span>
          <h1>Business settings</h1>
          <p>Control business information shown on the website, billing tax and invoice numbering. New orders and settlements use these tax values immediately.</p>
        </div>
        <div className="page-actions">
          {dirty ? <span className="pill pill-warning">Unsaved changes</span> : <span className="pill pill-green">Saved</span>}
          <Button label="Reset" variant="secondary" isDisabled={!dirty || busy} onClick={reset} />
          <Button label={busy ? 'Saving…' : 'Save settings'} variant="primary" icon={<Save size={15} />} isDisabled={busy || !dirty} onClick={save} />
        </div>
      </div>

      {!data.settings ? (
        <div className="notif-banner" style={{background: '#3a2a1c', borderColor: '#6e4a28', color: '#f5d9b8'}}>
          <div>
            <strong style={{color: '#ffc98f'}}>Settings row not loaded</strong>
            The cafe_settings row could not be read with your session. Apply the Supabase migrations and confirm your profile has the owner role.
          </div>
        </div>
      ) : null}

      <div className="grid-main-side">
        <div className="form-stack">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Business identity</h2>
                <p>Verified from the supplied Google Maps listing. Edit only when the café&apos;s details genuinely change.</p>
              </div>
              <Building2 size={17} color="var(--cb-orange-deep)" />
            </div>
            <div className="panel-body">
              <div className="form-grid">
                <TextInput label="Business name" value={draft.business_name} onChange={(v) => update({...draft, business_name: v.slice(0, 120)})} isRequired width="100%" />
                <TextInput label="Tagline" value={draft.tagline} onChange={(v) => update({...draft, tagline: v.slice(0, 200)})} placeholder="Your Everyday Coffee Destination" width="100%" />
              </div>
              <div style={{marginTop: 12}}>
                <TextInput label="Full address" value={draft.address} onChange={(v) => update({...draft, address: v.slice(0, 400)})} isRequired width="100%" />
              </div>
              <div className="form-grid" style={{marginTop: 12}}>
                <TextInput label="Phone" value={draft.phone} onChange={(v) => update({...draft, phone: v.slice(0, 30)})} isRequired width="100%" />
                <TextInput label="Contact email (optional)" type="email" value={draft.email} onChange={(v) => update({...draft, email: v})} placeholder="hello@example.com" width="100%" />
              </div>
              <div style={{marginTop: 12}}>
                <TextInput label="Official Instagram URL" value={draft.instagram_url} onChange={(v) => update({...draft, instagram_url: v.slice(0, 300)})} width="100%" />
              </div>
              <div className="form-grid" style={{marginTop: 12}}>
                <TextInput label="Google Maps listing URL" value={draft.map_url} onChange={(v) => update({...draft, map_url: v.slice(0, 500)})} width="100%" />
                <TextInput label="Google Maps directions URL" value={draft.directions_url} onChange={(v) => update({...draft, directions_url: v.slice(0, 500)})} width="100%" />
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Billing, tax &amp; invoices</h2>
                <p>Applied by the database at order creation and settlement. Percentages are used exactly as shown on the bill.</p>
              </div>
              <BadgeIndianRupee size={17} color="var(--cb-orange-deep)" />
            </div>
            <div className="panel-body">
              <div className="form-grid">
                <TextInput
                  label="Tax / GST percent (%)"
                  type="text"
                  value={draft.tax_percent}
                  onChange={(v) => update({...draft, tax_percent: v})}
                  inputMode="decimal"
                  isRequired
                  width="100%"
                  description="The seeded menu uses placeholder pricing; set the real tax rate before going live."
                />
                <TextInput
                  label="Service charge percent (%)"
                  type="text"
                  value={draft.service_charge_percent}
                  onChange={(v) => update({...draft, service_charge_percent: v})}
                  inputMode="decimal"
                  isRequired
                  width="100%"
                />
                <TextInput
                  label="Invoice prefix"
                  value={draft.invoice_prefix}
                  onChange={(v) => update({...draft, invoice_prefix: v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)})}
                  placeholder="TCB"
                  isRequired
                  width="100%"
                  description="1–8 capital letters or numbers. Invoices look like TCB-YYMMDD-0001."
                />
                <TextInput
                  label="GSTIN (optional)"
                  value={draft.gst_number}
                  onChange={(v) => update({...draft, gst_number: v.slice(0, 30)})}
                  placeholder="Printed on receipts when set"
                  width="100%"
                />
              </div>
              <p className="form-note">
                Card numbers are never collected or stored. Card payments record only the terminal reference. Changing tax rates affects new orders and unsettled bills at the moment of settlement.
              </p>
            </div>
          </section>
        </div>

        <div className="form-stack">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Verified listing record</h2>
                <p>Reference data from the supplied Google Maps share link.</p>
              </div>
              <MapPin size={17} color="var(--cb-orange-deep)" />
            </div>
            <div className="panel-body">
              <div className="kv-list">
                <div className="kv-row">
                  <span>Listing name</span>
                  <span>{VERIFIED_BUSINESS.name}</span>
                </div>
                <div className="kv-row">
                  <span>Google feature ID</span>
                  <span className="mono" style={{fontSize: 11}}>{VERIFIED_BUSINESS.googleFeatureId}</span>
                </div>
                <div className="kv-row">
                  <span>Google CID (ludocid)</span>
                  <span className="mono">{VERIFIED_BUSINESS.googleCid}</span>
                </div>
                <div className="kv-row">
                  <span>Rating snapshot (28 Dec 2026)</span>
                  <span>
                    {VERIFIED_BUSINESS.googleRating} ★ · {VERIFIED_BUSINESS.googleReviewCount} reviews
                  </span>
                </div>
                <div className="kv-row">
                  <span>Coordinates</span>
                  <span className="mono" style={{fontSize: 11.5}}>
                    {VERIFIED_BUSINESS.latitude}, {VERIFIED_BUSINESS.longitude}
                  </span>
                </div>
                <div className="kv-row">
                  <span>Share link used</span>
                  <span style={{wordBreak: 'break-all', fontSize: 11.5}}>{VERIFIED_BUSINESS.sourceUrl}</span>
                </div>
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Opening hours</h2>
                <p>Verified from the Google listing.</p>
              </div>
              <Clock size={17} color="var(--cb-orange-deep)" />
            </div>
            <div className="panel-body">
              <div className="kv-list">
                <div className="kv-row">
                  <span>Every day</span>
                  <span>11:00 AM – 12:00 AM</span>
                </div>
                <div className="kv-row">
                  <span>Public reservation slots</span>
                  <span>11:00 AM – 11:30 PM</span>
                </div>
              </div>
              <p className="form-note" style={{marginTop: 12}}>
                Opening hours feed the structured data and contact page. If the café changes hours, update them in Supabase cafe_settings.opening_hours and in the page copy so all sources stay consistent.
              </p>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Security notes</h2>
                <p>Why these fields are safe to edit here.</p>
              </div>
              <ShieldCheck size={17} color="var(--cb-orange-deep)" />
            </div>
            <div className="panel-body">
              <ul style={{margin: 0, paddingLeft: 18, fontSize: 12.5, color: 'var(--cb-muted)', lineHeight: 1.7}}>
                <li>Only a signed-in owner can update settings — enforced by Postgres RLS and the server action.</li>
                <li>The Supabase service-role key is used only on the server for staff provisioning; it never reaches the browser.</li>
                <li>Every settings change is written to audit logs with your account ID.</li>
                <li>Tax and invoice numbering are applied inside the transactional settle_order RPC.</li>
              </ul>
            </div>
          </section>
        </div>
      </div>

      <div className="flex justify-between items-center gap-3 flex-wrap" style={{marginTop: 18}}>
        <p className="form-note" style={{margin: 0}}>
          <Phone size={12} style={{verticalAlign: '-1px', marginRight: 4}} />
          Verified phone: {VERIFIED_BUSINESS.phone} · Verified listing: {VERIFIED_BUSINESS.shortAddress}
        </p>
        <div className="flex gap-2">
          <Button label="Reset" variant="secondary" isDisabled={!dirty || busy} onClick={reset} />
          <Button label={busy ? 'Saving…' : 'Save settings'} variant="primary" icon={<Save size={15} />} isDisabled={busy || !dirty} onClick={save} />
        </div>
      </div>
    </div>
  );
}
