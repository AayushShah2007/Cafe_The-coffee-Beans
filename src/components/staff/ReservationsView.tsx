'use client';

import {useMemo, useState} from 'react';
import {useRouter} from 'next/navigation';
import {CalendarCheck, CalendarClock, Check, Clock, Search, Trash2, Users, X} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import type {Profile, WorkspaceData} from '@/lib/staff-types';
import type {ReservationStatus} from '@/lib/types';
import {RESERVATION_STATUS_LABEL} from '@/lib/constants';
import {formatDate, toLocalISODate} from '@/lib/utils';
import {deleteReservationAction, reviewReservationAction} from '@/app/actions/reservations';
import {EmptyState, MetricCard, ReservationStatusPill, useRealtimeRefresh} from './ui';

export function ReservationsView({profile, data}: {profile: Profile; data: WorkspaceData}) {
  const router = useRouter();
  const toast = useToast();
  useRealtimeRefresh(['reservations']);
  const [statusFilter, setStatusFilter] = useState<'all' | ReservationStatus>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const today = toLocalISODate();

  const stats = useMemo(() => {
    const pending = data.reservations.filter((r) => r.status === 'pending');
    const upcomingApproved = data.reservations.filter((r) => r.status === 'approved' && r.reservation_date >= today);
    return {
      pending: pending.length,
      approvedUpcoming: upcomingApproved.length,
      upcomingGuests: upcomingApproved.reduce((s, r) => s + Number(r.guest_count), 0),
      total: data.reservations.length,
    };
  }, [data.reservations, today]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.reservations.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q && !`${r.name} ${r.phone} ${r.email ?? ''} ${r.special_request ?? ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data.reservations, statusFilter, search]);

  async function review(id: string, status: ReservationStatus) {
    if (status === 'rejected' && !window.confirm('Reject this reservation request? The guest is not notified automatically — please call them.')) return;
    setBusyId(id);
    const result = await reviewReservationAction(id, status);
    setBusyId(null);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not update the reservation.', type: 'error'});
      return;
    }
    toast({body: result.message ?? 'Reservation updated.', type: 'info'});
    router.refresh();
  }

  async function remove(id: string, name: string) {
    if (!window.confirm(`Delete the reservation for ${name}? This cannot be undone.`)) return;
    setBusyId(id);
    const result = await deleteReservationAction(id);
    setBusyId(null);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not delete the reservation.', type: 'error'});
      return;
    }
    toast({body: result.message ?? 'Reservation deleted.', type: 'info'});
    router.refresh();
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="eyebrow">Front of house</span>
          <h1>Reservations</h1>
          <p>Requests from the public website arrive as pending. Approve, reject or cancel them here — the website never confirms a booking automatically.</p>
        </div>
      </div>

      <div className="metric-grid">
        <MetricCard label="Pending review" value={stats.pending} sub="New website requests" tone={stats.pending ? 'orange' : 'light'} icon={<Clock size={13} />} />
        <MetricCard label="Approved upcoming" value={stats.approvedUpcoming} sub="Today or later" icon={<CalendarCheck size={13} />} />
        <MetricCard label="Guests expected" value={stats.upcomingGuests} sub="Across approved upcoming bookings" tone="dark" icon={<Users size={13} />} />
        <MetricCard label="All requests" value={stats.total} sub="Including past and closed" icon={<CalendarClock size={13} />} />
      </div>

      <div className="panel section-gap">
        <div className="panel-head">
          <div>
            <h2>Reservation requests</h2>
            <p>Newest requests first. Call the guest if you need to change a time or party size.</p>
          </div>
          <div className="toolbar-filters">
            <SelectorStatus value={statusFilter} onChange={setStatusFilter} />
            <div style={{minWidth: 200}}>
              <TextInput
                label="Search reservations"
                isLabelHidden
                type="search"
                value={search}
                onChange={setSearch}
                placeholder="Name, phone or request…"
                startIcon={<Search size={15} />}
                hasClear
                width="100%"
              />
            </div>
          </div>
        </div>

        {!data.reservations.length ? (
          <EmptyState
            title="No reservation requests yet"
            description="When a guest submits the reservation form on the website, the request appears here for review."
            figure="drawer"
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No reservations match"
            description="Try another status or search term."
            figure="query"
            action={
              <Button
                label="Clear filters"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setStatusFilter('all');
                  setSearch('');
                }}
              />
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="cb-table">
              <thead>
                <tr>
                  <th>Guest</th>
                  <th>Date &amp; time</th>
                  <th className="num">Guests</th>
                  <th>Special request</th>
                  <th>Requested</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <span className="strong">{r.name}</span>
                      <span className="sub">
                        <a href={`tel:${r.phone}`} style={{textDecoration: 'underline'}}>{r.phone}</a>
                        {r.email ? ` · ${r.email}` : ''}
                      </span>
                    </td>
                    <td className="nowrap">
                      <span className="strong">{formatDate(r.reservation_date)}</span>
                      <span className="sub">{String(r.reservation_time).slice(0, 5)}</span>
                    </td>
                    <td className="num strong">{r.guest_count}</td>
                    <td style={{maxWidth: 260}}>{r.special_request || '—'}</td>
                    <td className="nowrap">
                      {formatDate(r.created_at)}
                      <span className="sub">via website</span>
                    </td>
                    <td><ReservationStatusPill status={r.status} /></td>
                    <td>
                      <div className="actions">
                        {r.status === 'pending' ? (
                          <>
                            <Button label="Approve" variant="primary" size="sm" icon={<Check size={13} />} isDisabled={busyId === r.id} onClick={() => review(r.id, 'approved')} />
                            <Button label="Reject" variant="ghost" size="sm" icon={<X size={13} />} isDisabled={busyId === r.id} onClick={() => review(r.id, 'rejected')} />
                          </>
                        ) : null}
                        {r.status === 'approved' ? (
                          <Button label="Cancel booking" variant="secondary" size="sm" icon={<X size={13} />} isDisabled={busyId === r.id} onClick={() => review(r.id, 'cancelled')} />
                        ) : null}
                        {profile.role === 'owner' ? (
                          <Button label="Delete" variant="ghost" size="sm" icon={<Trash2 size={13} />} isDisabled={busyId === r.id} onClick={() => remove(r.id, r.name)} />
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="panel-foot">
          Reservation requests do not automatically block tables. Use the Tables module to hold a table if needed. Statuses: {Object.values(RESERVATION_STATUS_LABEL).join(' · ')}.
        </div>
      </div>
    </div>
  );
}

function SelectorStatus({value, onChange}: {value: 'all' | ReservationStatus; onChange: (value: 'all' | ReservationStatus) => void}) {
  return (
    <div className="cb-segmented" role="group" aria-label="Filter by reservation status">
      {(['all', 'pending', 'approved', 'rejected', 'cancelled'] as const).map((s) => (
        <button key={s} type="button" className={value === s ? 'is-active' : ''} onClick={() => onChange(s)}>
          {s === 'all' ? 'All' : RESERVATION_STATUS_LABEL[s].split(' ')[0]}
        </button>
      ))}
    </div>
  );
}
