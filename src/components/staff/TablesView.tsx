'use client';

import {useMemo, useState} from 'react';
import {useRouter} from 'next/navigation';
import {Armchair, Pencil, Plus, Trash2, Users} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import type {WorkspaceData} from '@/lib/staff-types';
import type {DiningTable, TableStatus} from '@/lib/types';
import {formatTime, inr} from '@/lib/utils';
import {deleteTableAction, saveTableAction, setTableStatusAction} from '@/app/actions/tables';
import {EmptyState, MetricCard, OrderStatusPill, TableStatusPill, useRealtimeRefresh} from './ui';

const STATUS_OPTIONS: Array<{value: TableStatus; label: string}> = [
  {value: 'available', label: 'Available'},
  {value: 'occupied', label: 'Occupied'},
  {value: 'reserved', label: 'Reserved'},
  {value: 'inactive', label: 'Inactive'},
];

interface TableForm {
  id?: string;
  label: string;
  capacity: string;
  zone: string;
  status: TableStatus;
}

const EMPTY_FORM: TableForm = {label: '', capacity: '2', zone: 'Indoor', status: 'available'};

export function TablesView({data}: {data: WorkspaceData}) {
  const router = useRouter();
  const toast = useToast();
  useRealtimeRefresh(['dining_tables', 'orders']);
  const [form, setForm] = useState<TableForm | null>(null);
  const [busy, setBusy] = useState(false);

  const stats = useMemo(
    () => ({
      total: data.tables.length,
      available: data.tables.filter((t) => t.status === 'available').length,
      occupied: data.tables.filter((t) => t.status === 'occupied').length,
      reserved: data.tables.filter((t) => t.status === 'reserved').length,
      seats: data.tables.filter((t) => t.status !== 'inactive').reduce((s, t) => s + Number(t.capacity), 0),
    }),
    [data.tables],
  );

  async function save() {
    if (!form) return;
    setBusy(true);
    const result = await saveTableAction({
      id: form.id,
      label: form.label.trim(),
      capacity: Number(form.capacity),
      zone: form.zone.trim() || 'Indoor',
      status: form.status,
    });
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not save the table.', type: 'error'});
      return;
    }
    toast({body: result.message ?? 'Table saved.', type: 'info'});
    setForm(null);
    router.refresh();
  }

  async function changeStatus(table: DiningTable, status: TableStatus) {
    setBusy(true);
    const result = await setTableStatusAction(table.id, status);
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not update the table.', type: 'error'});
      return;
    }
    toast({body: `Table ${table.label} marked ${status}.`, type: 'info'});
    router.refresh();
  }

  async function remove(table: DiningTable) {
    if (!window.confirm(`Delete Table ${table.label}? This cannot be undone.`)) return;
    setBusy(true);
    const result = await deleteTableAction(table.id);
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not delete the table.', type: 'error'});
      return;
    }
    toast({body: result.message ?? 'Table deleted.', type: 'info'});
    router.refresh();
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="eyebrow">Floor plan</span>
          <h1>Tables</h1>
          <p>Add dining tables, change their status and see which tables have open orders. New orders mark a table occupied and settlement releases it automatically.</p>
        </div>
        <div className="page-actions">
          <Button label="Add table" variant="primary" icon={<Plus size={15} />} onClick={() => setForm({...EMPTY_FORM})} />
        </div>
      </div>

      <div className="metric-grid">
        <MetricCard label="Total tables" value={stats.total} sub={`${stats.seats} seats across active tables`} icon={<Armchair size={13} />} />
        <MetricCard label="Available" value={stats.available} sub="Ready for walk-ins" tone="orange" />
        <MetricCard label="Occupied" value={stats.occupied} sub="Open order in progress" tone="dark" />
        <MetricCard label="Reserved" value={stats.reserved} sub="Held for a booking" icon={<Users size={13} />} />
      </div>

      <div className="panel section-gap">
        {data.tables.length === 0 ? (
          <EmptyState
            title="No tables yet"
            description="Add your first dining table so waiters can start dine-in orders."
            figure="lockers"
            action={<Button label="Add table" variant="primary" icon={<Plus size={15} />} onClick={() => setForm({...EMPTY_FORM})} />}
          />
        ) : (
          <div className="panel-body">
            <div className="table-grid">
              {data.tables.map((t) => {
                const openOrders = data.orders.filter((o) => o.table_id === t.id);
                return (
                  <div className={`table-tile ${t.status === 'occupied' ? 'is-occupied' : ''} ${t.status === 'reserved' ? 'is-reserved' : ''} ${t.status === 'inactive' ? 'is-inactive' : ''}`} key={t.id} style={{cursor: 'default'}}>
                    <div className="table-tile-top">
                      <div>
                        <div className="table-tile-label">T{t.label}</div>
                        <div className="table-tile-meta" style={{marginTop: 4}}>
                          {t.capacity} seats · {t.zone}
                        </div>
                      </div>
                      <TableStatusPill status={t.status} />
                    </div>

                    {openOrders.length > 0 ? (
                      <div style={{display: 'grid', gap: 6}}>
                        {openOrders.slice(0, 2).map((o) => (
                          <div key={o.id} style={{fontSize: 11.5, background: 'var(--cb-white)', borderRadius: 6, padding: '6px 8px', border: '1px solid var(--cb-line)'}}>
                            <div className="flex items-center justify-between gap-2">
                              <strong style={{fontFamily: 'var(--cb-display)', fontSize: 12}}>{o.order_number}</strong>
                              <OrderStatusPill status={o.status} />
                            </div>
                            <div style={{color: 'var(--cb-muted)', marginTop: 3}}>
                              {formatTime(o.created_at)} · {inr(o.total)} · {(o.order_items ?? []).reduce((s, it) => s + Number(it.quantity), 0)} items
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="table-tile-meta">No open order on this table.</div>
                    )}

                    <div style={{display: 'grid', gap: 6}}>
                      <Selector
                        label="Table status"
                        isLabelHidden
                        value={t.status}
                        onChange={(v) => {
                          if (v && v !== t.status) changeStatus(t, v as TableStatus);
                        }}
                        options={STATUS_OPTIONS}
                        width="100%"
                        size="sm"
                      />
                      <div className="flex gap-2">
                        <Button
                          label="Edit"
                          variant="secondary"
                          size="sm"
                          icon={<Pencil size={13} />}
                          onClick={() => setForm({id: t.id, label: t.label, capacity: String(t.capacity), zone: t.zone, status: t.status})}
                        />
                        <Button label="Delete" variant="ghost" size="sm" icon={<Trash2 size={13} />} onClick={() => remove(t)} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <div className="panel-foot">
          Changes are written with your signed-in session, so the database verifies your role and branch before saving.
        </div>
      </div>

      {form ? (
        <Dialog
          isOpen
          onOpenChange={(open) => {
            if (!open) setForm(null);
          }}
          width={470}
          padding={0}
        >
          <div className="staff-modal">
            <h2>{form.id ? 'Edit table' : 'Add table'}</h2>
            <p className="modal-sub">Tables are shown to waiters and at the cashier POS for dine-in orders.</p>
            <div className="form-grid">
              <TextInput
                label="Table label"
                value={form.label}
                onChange={(v) => setForm({...form, label: v.slice(0, 20)})}
                placeholder="1, 2, A1…"
                isRequired
                width="100%"
              />
              <TextInput
                label="Capacity (seats)"
                type="text"
                value={form.capacity}
                onChange={(v) => setForm({...form, capacity: v})}
                inputMode="numeric"
                isRequired
                width="100%"
              />
              <TextInput
                label="Zone"
                value={form.zone}
                onChange={(v) => setForm({...form, zone: v.slice(0, 40)})}
                placeholder="Indoor, Outdoor, Window…"
                width="100%"
              />
              <Selector
                label="Status"
                value={form.status}
                onChange={(v) => setForm({...form, status: (v as TableStatus) ?? 'available'})}
                options={STATUS_OPTIONS}
                width="100%"
              />
            </div>
            <div className="modal-footer">
              <Button label="Cancel" variant="secondary" onClick={() => setForm(null)} />
              <Button label={busy ? 'Saving…' : 'Save table'} variant="primary" isDisabled={busy} onClick={save} />
            </div>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
