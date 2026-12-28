'use client';

import {useMemo, useState} from 'react';
import {useRouter} from 'next/navigation';
import {Mail, MailOpen, Search, Trash2} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import type {Profile, WorkspaceData} from '@/lib/staff-types';
import {formatDate, formatTime} from '@/lib/utils';
import {deleteMessageAction, markMessageReadAction} from '@/app/actions/reservations';
import {EmptyState, MetricCard, useRealtimeRefresh} from './ui';

export function MessagesView({profile, data}: {profile: Profile; data: WorkspaceData}) {
  const router = useRouter();
  const toast = useToast();
  useRealtimeRefresh(['contact_messages']);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const unread = data.messages.filter((m) => !m.is_read);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.messages.filter((m) => {
      if (filter === 'unread' && m.is_read) return false;
      if (q && !`${m.name} ${m.email} ${m.phone ?? ''} ${m.message}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data.messages, filter, search]);

  async function toggleRead(id: string, isRead: boolean) {
    setBusyId(id);
    const result = await markMessageReadAction(id, !isRead);
    setBusyId(null);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not update the message.', type: 'error'});
      return;
    }
    router.refresh();
  }

  async function remove(id: string, name: string) {
    if (!window.confirm(`Delete the message from ${name}? This cannot be undone.`)) return;
    setBusyId(id);
    const result = await deleteMessageAction(id);
    setBusyId(null);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not delete the message.', type: 'error'});
      return;
    }
    toast({body: result.message ?? 'Message deleted.', type: 'info'});
    router.refresh();
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="eyebrow">Website inbox</span>
          <h1>Messages</h1>
          <p>Enquiries sent through the website contact form. Reply from your own email or phone — the platform does not send replies automatically.</p>
        </div>
      </div>

      <div className="metric-grid" style={{gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))'}}>
        <MetricCard label="Unread messages" value={unread.length} sub="Waiting for a reply" tone={unread.length ? 'orange' : 'light'} icon={<Mail size={13} />} />
        <MetricCard label="All messages" value={data.messages.length} sub="Newest first" icon={<MailOpen size={13} />} />
      </div>

      <div className="panel section-gap">
        <div className="panel-head">
          <div>
            <h2>Contact form messages</h2>
            <p>Only the owner and manager can read these messages.</p>
          </div>
          <div className="toolbar-filters">
            <div className="cb-segmented" role="group" aria-label="Message filter">
              <button type="button" className={filter === 'all' ? 'is-active' : ''} onClick={() => setFilter('all')}>
                All
              </button>
              <button type="button" className={filter === 'unread' ? 'is-active' : ''} onClick={() => setFilter('unread')}>
                Unread ({unread.length})
              </button>
            </div>
            <div style={{minWidth: 210}}>
              <TextInput
                label="Search messages"
                isLabelHidden
                type="search"
                value={search}
                onChange={setSearch}
                placeholder="Name, email or text…"
                startIcon={<Search size={15} />}
                hasClear
                width="100%"
              />
            </div>
          </div>
        </div>

        {!data.messages.length ? (
          <EmptyState title="No messages yet" description="Enquiries from the website contact form will appear here." figure="relay" />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={filter === 'unread' && !search ? 'You are all caught up' : 'No messages match'}
            description={filter === 'unread' && !search ? 'Every message has been read.' : 'Try a different search term or filter.'}
            figure={filter === 'unread' && !search ? 'phosphor' : 'query'}
            action={
              <Button
                label="Show all messages"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setFilter('all');
                  setSearch('');
                }}
              />
            }
          />
        ) : (
          <div className="list-rows">
            {filtered.map((m) => (
              <article key={m.id} className="list-row" style={{alignItems: 'flex-start', flexWrap: 'wrap', gap: 14, paddingBlock: 16, background: m.is_read ? undefined : '#fef8ef'}}>
                <div style={{flex: 1, minWidth: 240}}>
                  <div className="flex items-center gap-2 flex-wrap" style={{marginBottom: 4}}>
                    <strong style={{fontSize: 14}}>{m.name}</strong>
                    {!m.is_read ? <span className="pill pill-orange">New</span> : null}
                    <span style={{fontSize: 11.5, color: 'var(--cb-muted)'}}>
                      {formatDate(m.created_at)} · {formatTime(m.created_at)}
                    </span>
                  </div>
                  <div style={{fontSize: 12.5, color: 'var(--cb-muted)', marginBottom: 8, wordBreak: 'break-word'}}>
                    <a href={`mailto:${m.email}`} style={{textDecoration: 'underline'}}>{m.email}</a>
                    {m.phone ? (
                      <>
                        {' · '}
                        <a href={`tel:${m.phone}`} style={{textDecoration: 'underline'}}>{m.phone}</a>
                      </>
                    ) : null}
                  </div>
                  <p style={{margin: 0, fontSize: 13.5, lineHeight: 1.55, whiteSpace: 'pre-wrap'}}>{m.message}</p>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <Button
                    label={m.is_read ? 'Mark unread' : 'Mark read'}
                    variant="secondary"
                    size="sm"
                    isDisabled={busyId === m.id}
                    onClick={() => toggleRead(m.id, m.is_read)}
                  />
                  {profile.role === 'owner' ? (
                    <Button label="Delete" variant="ghost" size="sm" icon={<Trash2 size={13} />} isDisabled={busyId === m.id} onClick={() => remove(m.id, m.name)} />
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
