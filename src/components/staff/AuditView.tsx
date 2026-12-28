'use client';

import {useMemo, useState} from 'react';
import {Search, ShieldCheck} from 'lucide-react';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Button} from '@astryxdesign/core/Button';
import type {WorkspaceData} from '@/lib/staff-types';
import {formatDate, formatTime} from '@/lib/utils';
import {EmptyState, MetricCard, RolePill} from './ui';

export function AuditView({data}: {data: WorkspaceData}) {
  const [search, setSearch] = useState('');
  const logs = data.auditLogs;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((l) =>
      `${l.action} ${l.entity_type} ${l.profiles?.full_name ?? ''} ${JSON.stringify(l.details ?? {})}`.toLowerCase().includes(q),
    );
  }, [logs, search]);

  const stats = useMemo(() => {
    const sensitive = logs.filter((l) => /staff\.|settings\.|gallery\.|menu\.deleted|expense\.deleted|order\.settled/.test(l.action));
    return {
      total: logs.length,
      entityTypes: new Set(logs.map((l) => l.entity_type)).size,
      sensitive: sensitive.length,
      actors: new Set(logs.map((l) => l.actor_id).filter(Boolean)).size,
    };
  }, [logs]);

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="eyebrow">Security trail</span>
          <h1>Audit logs</h1>
          <p>Every sensitive administrative action is recorded: staff changes, settlements, expenses, menu edits, settings, gallery and website updates. Visible to the owner only.</p>
        </div>
      </div>

      <div className="metric-grid">
        <MetricCard label="Logged events" value={stats.total} sub="Latest 300 shown" icon={<ShieldCheck size={13} />} />
        <MetricCard label="Entity types" value={stats.entityTypes} sub="Records covered by the trail" tone="orange" />
        <MetricCard label="Sensitive actions" value={stats.sensitive} sub="Staff, money, settings, menu, gallery" tone="dark" />
        <MetricCard label="Distinct actors" value={stats.actors} sub="Accounts with logged actions" />
      </div>

      <div className="panel section-gap">
        <div className="panel-head">
          <div>
            <h2>Event history</h2>
            <p>Newest first. RLS allows only the owner to read this table.</p>
          </div>
          <div style={{minWidth: 240, maxWidth: '100%'}}>
            <TextInput
              label="Search audit logs"
              isLabelHidden
              type="search"
              value={search}
              onChange={setSearch}
              placeholder="Action, employee or detail…"
              startIcon={<Search size={15} />}
              hasClear
              width="100%"
            />
          </div>
        </div>

        {!logs.length ? (
          <EmptyState title="No audit events yet" description="Actions such as saving settings, creating staff or settling bills are logged here automatically." figure="drawer" />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No events match that search"
            description="Try an action name such as staff.created or order.settled."
            figure="query"
            action={<Button label="Clear search" variant="secondary" size="sm" onClick={() => setSearch('')} />}
          />
        ) : (
          <div className="table-wrap">
            <table className="cb-table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((log) => (
                  <tr key={log.id}>
                    <td className="nowrap">
                      {formatDate(log.created_at)}
                      <span className="sub">{formatTime(log.created_at)}</span>
                    </td>
                    <td>
                      <span className="strong">{log.profiles?.full_name ?? 'System / provisioning'}</span>
                      {log.profiles?.role ? (
                        <span className="sub">
                          <RolePill role={log.profiles.role} />
                        </span>
                      ) : null}
                    </td>
                    <td>
                      <span className="mono" style={{background: '#f3ede4', padding: '3px 6px', borderRadius: 4}}>{log.action}</span>
                    </td>
                    <td>
                      {log.entity_type}
                      {log.entity_id ? <span className="sub mono">{log.entity_id.slice(0, 8)}…</span> : null}
                    </td>
                    <td style={{maxWidth: 380}}>
                      {log.details && Object.keys(log.details).length ? (
                        <code style={{fontSize: 11, color: 'var(--cb-muted)', wordBreak: 'break-word', whiteSpace: 'pre-wrap'}}>{JSON.stringify(log.details)}</code>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="panel-foot">
          Audit logs are append-only for staff: RLS lets signed-in staff insert their own entries (via server actions and RPCs) but only the owner can read them. Database-level changes by the service role are logged with a null actor.
        </div>
      </div>
    </div>
  );
}
