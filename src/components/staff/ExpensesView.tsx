'use client';

import {useMemo, useRef, useState, type ComponentProps} from 'react';
import {useRouter} from 'next/navigation';
import {Download, Eye, Paperclip, Plus, Search, Trash2, Wallet} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {DateInput} from '@astryxdesign/core/DateInput';
import {useToast} from '@astryxdesign/core/Toast';
import type {Profile, WorkspaceData} from '@/lib/staff-types';
import type {Expense} from '@/lib/types';
import {daysAgo, downloadCSV, formatDate, inr, toLocalISODate} from '@/lib/utils';
import {deleteExpenseAction, saveExpenseAction} from '@/app/actions/expenses';
import {uploadFileToBucket} from '@/lib/upload';
import {EmptyState, MetricCard, useRealtimeRefresh} from './ui';

interface ExpenseForm {
  id?: string;
  category_id: string;
  amount: string;
  description: string;
  expense_date: string;
  receipt_url: string;
}

export function ExpensesView({profile, data}: {profile: Profile; data: WorkspaceData}) {
  const router = useRouter();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);
  useRealtimeRefresh(['expenses']);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [period, setPeriod] = useState<'month' | '30' | 'all'>('month');
  const [form, setForm] = useState<ExpenseForm | null>(null);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<Expense | null>(null);

  const today = toLocalISODate();
  const monthStart = toLocalISODate(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const fromDate = period === 'month' ? monthStart : period === '30' ? daysAgo(30) : '0000-00-00';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.expenses.filter((e) => {
      if (e.expense_date < fromDate) return false;
      if (categoryFilter !== 'all' && e.category_id !== categoryFilter) return false;
      if (q && !`${e.description} ${e.expense_categories?.name ?? ''} ${e.profiles?.full_name ?? ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data.expenses, fromDate, categoryFilter, search]);

  const total = filtered.reduce((s, e) => s + Number(e.amount), 0);
  const todayTotal = data.expenses.filter((e) => e.expense_date === today).reduce((s, e) => s + Number(e.amount), 0);
  const monthTotal = data.expenses.filter((e) => e.expense_date >= monthStart).reduce((s, e) => s + Number(e.amount), 0);
  const topCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of filtered) {
      const name = e.expense_categories?.name ?? 'Other';
      map.set(name, (map.get(name) ?? 0) + Number(e.amount));
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1])[0] ?? null;
  }, [filtered]);

  function openNew() {
    setForm({
      category_id: data.expenseCategories[0]?.id ?? '',
      amount: '',
      description: '',
      expense_date: today,
      receipt_url: '',
    });
  }

  async function uploadReceipt(file: File | null) {
    if (!file || !form) return;
    if (file.size > 10 * 1024 * 1024) {
      toast({body: 'Receipt must be 10 MB or smaller.', type: 'error'});
      return;
    }
    setUploading(true);
    const uploaded = await uploadFileToBucket('receipts', file, profile.branch_id);
    setUploading(false);
    if (uploaded.error || !uploaded.path) {
      toast({body: uploaded.error ?? 'Receipt upload failed.', type: 'error'});
      return;
    }
    setForm({...form, receipt_url: uploaded.path});
    toast({body: 'Receipt attached. It is stored privately.', type: 'info'});
  }

  async function save() {
    if (!form) return;
    setBusy(true);
    const result = await saveExpenseAction({
      id: form.id,
      category_id: form.category_id,
      amount: Number(form.amount),
      description: form.description.trim(),
      expense_date: form.expense_date,
      receipt_url: form.receipt_url || undefined,
    });
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not save the expense.', type: 'error'});
      return;
    }
    toast({body: result.message ?? 'Expense saved.', type: 'info'});
    setForm(null);
    router.refresh();
  }

  async function remove(expense: Expense) {
    if (!window.confirm(`Delete this ${inr(expense.amount)} expense? This cannot be undone.`)) return;
    setBusy(true);
    const result = await deleteExpenseAction(expense.id);
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not delete the expense.', type: 'error'});
      return;
    }
    toast({body: result.message ?? 'Expense deleted.', type: 'info'});
    router.refresh();
  }

  function exportCsv() {
    downloadCSV(
      `coffee-bean-expenses-${today}.csv`,
      filtered.map((e) => ({
        date: e.expense_date,
        category: e.expense_categories?.name ?? '',
        amount: e.amount,
        description: e.description,
        recorded_by: e.profiles?.full_name ?? '',
        has_receipt: e.receipt_url ? 'yes' : 'no',
      })),
      ['date', 'category', 'amount', 'description', 'recorded_by', 'has_receipt'],
    );
  }

  const isOwner = profile.role === 'owner';
  const categoryOptions = data.expenseCategories.map((c) => ({value: c.id, label: c.name}));

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="eyebrow">Cash out</span>
          <h1>Expenses</h1>
          <p>Record rent, utilities, ingredients, supplies and other café costs. Each entry carries the employee who recorded it and an optional private receipt.</p>
        </div>
        <div className="page-actions">
          <Button label="Export CSV" variant="secondary" icon={<Download size={15} />} onClick={exportCsv} />
          <Button label="Add expense" variant="primary" icon={<Plus size={15} />} onClick={openNew} />
        </div>
      </div>

      <div className="metric-grid">
        <MetricCard label="Total this month" value={inr(Math.round(monthTotal))} sub={`Since ${formatDate(monthStart)}`} tone="dark" icon={<Wallet size={13} />} />
        <MetricCard label="Today" value={inr(Math.round(todayTotal))} sub="Recorded today" />
        <MetricCard label="Filtered total" value={inr(Math.round(total))} sub={`${filtered.length} entries in view`} tone="orange" />
        <MetricCard label="Largest category" value={topCategory ? topCategory[0] : '—'} sub={topCategory ? inr(Math.round(topCategory[1])) : 'No expenses in view'} />
      </div>

      <div className="panel section-gap">
        <div className="panel-head">
          <div>
            <h2>Expense records</h2>
            <p>Managers can record operational expenses. Only the owner can delete an expense.</p>
          </div>
          <div className="toolbar-filters">
            <div className="cb-segmented" role="group" aria-label="Period">
              {(['month', '30', 'all'] as const).map((p) => (
                <button key={p} type="button" className={period === p ? 'is-active' : ''} onClick={() => setPeriod(p)}>
                  {p === 'month' ? 'This month' : p === '30' ? '30 days' : 'All'}
                </button>
              ))}
            </div>
            <Selector
              label="Category"
              isLabelHidden
              value={categoryFilter}
              onChange={setCategoryFilter}
              width={160}
              options={[{value: 'all', label: 'All categories'}, ...categoryOptions]}
            />
            <div style={{minWidth: 190}}>
              <TextInput
                label="Search expenses"
                isLabelHidden
                type="search"
                value={search}
                onChange={setSearch}
                placeholder="Search description…"
                startIcon={<Search size={15} />}
                hasClear
                width="100%"
              />
            </div>
          </div>
        </div>

        {!data.expenses.length ? (
          <EmptyState
            title="No expenses recorded yet"
            description="Record your first expense — rent, electricity, ingredients or supplies — to see real totals on the dashboard and reports."
            figure="drawer"
            action={<Button label="Record first expense" variant="primary" icon={<Plus size={15} />} onClick={openNew} isDisabled={!data.expenseCategories.length} />}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No expenses match these filters"
            description="Try another period, category or search term."
            figure="query"
            action={
              <Button
                label="Clear filters"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('all');
                  setPeriod('all');
                }}
              />
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="cb-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Category</th>
                  <th>Description</th>
                  <th>Recorded by</th>
                  <th>Receipt</th>
                  <th className="num">Amount</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((e) => (
                  <tr key={e.id}>
                    <td className="nowrap strong">{formatDate(e.expense_date)}</td>
                    <td>
                      <span className="pill pill-neutral">{e.expense_categories?.name ?? 'Other'}</span>
                    </td>
                    <td style={{maxWidth: 340}}>{e.description}</td>
                    <td>{e.profiles?.full_name ?? '—'}</td>
                    <td>
                      {e.receipt_url ? (
                        <Button
                          label="View"
                          variant="ghost"
                          size="sm"
                          icon={<Eye size={13} />}
                          onClick={() => {
                            if (e.receipt_signed_url) setViewing(e);
                            else toast({body: 'Receipt preview is not available. Ask the owner to check storage access.', type: 'error'});
                          }}
                        />
                      ) : (
                        <span style={{color: 'var(--cb-muted)', fontSize: 12}}>None</span>
                      )}
                    </td>
                    <td className="num strong">{inr(e.amount)}</td>
                    <td>
                      <div className="actions">
                        <Button
                          label="Edit"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setForm({
                              id: e.id,
                              category_id: e.category_id,
                              amount: String(e.amount),
                              description: e.description,
                              expense_date: e.expense_date,
                              receipt_url: e.receipt_url ?? '',
                            })
                          }
                        />
                        {isOwner ? <Button label="Delete" variant="ghost" size="sm" icon={<Trash2 size={13} />} isDisabled={busy} onClick={() => remove(e)} /> : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="panel-foot">
          Total shown: <strong>{inr(Math.round(total))}</strong> across {filtered.length} expense{filtered.length === 1 ? '' : 's'}.
        </div>
      </div>

      {form ? (
        <Dialog
          isOpen
          onOpenChange={(open) => {
            if (!open) setForm(null);
          }}
          width={540}
          padding={0}
          maxHeight="92dvh"
        >
          <div className="staff-modal">
            <h2>{form.id ? 'Edit expense' : 'Record expense'}</h2>
            <p className="modal-sub">Amounts are stored in INR and counted in reports for the selected expense date.</p>

            {!data.expenseCategories.length ? (
              <p className="form-note">Expense categories are not available. Check RLS and seed migrations.</p>
            ) : null}

            <div className="form-grid">
              <Selector
                label="Category"
                value={form.category_id}
                onChange={(v) => setForm({...form, category_id: v ?? ''})}
                options={categoryOptions}
                placeholder="Choose category"
                isRequired
                width="100%"
              />
              <TextInput
                label="Amount (₹)"
                type="text"
                value={form.amount}
                onChange={(v) => setForm({...form, amount: v})}
                placeholder="0"
                inputMode="decimal"
                isRequired
                width="100%"
              />
              <DateInput
                label="Expense date"
                value={form.expense_date as ComponentProps<typeof DateInput>['value']}
                onChange={(v) => setForm({...form, expense_date: v ?? today})}
                max={today as ComponentProps<typeof DateInput>['max']}
                isRequired
                width="100%"
              />
              <div>
                <div style={{fontFamily: 'var(--cb-display)', fontSize: 12, fontWeight: 600, marginBottom: 6}}>Receipt (optional)</div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  style={{display: 'none'}}
                  onChange={(e) => uploadReceipt(e.target.files?.[0] ?? null)}
                />
                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    label={uploading ? 'Uploading…' : form.receipt_url ? 'Replace receipt' : 'Attach receipt'}
                    variant="secondary"
                    size="sm"
                    icon={<Paperclip size={14} />}
                    isDisabled={uploading}
                    onClick={() => fileRef.current?.click()}
                  />
                  {form.receipt_url ? (
                    <button type="button" className="cart-item-remove" onClick={() => setForm({...form, receipt_url: ''})}>
                      Remove
                    </button>
                  ) : null}
                </div>
                <p className="form-note" style={{margin: '6px 0 0'}}>JPG, PNG, WebP or PDF · up to 10 MB · stored in the private receipts bucket.</p>
              </div>
            </div>

            <div style={{marginTop: 12}}>
              <TextArea
                label="Description"
                value={form.description}
                onChange={(v) => setForm({...form, description: v.slice(0, 500)})}
                placeholder="What was this expense for?"
                rows={3}
                isRequired
                width="100%"
              />
            </div>

            <div className="modal-footer">
              <Button label="Cancel" variant="secondary" onClick={() => setForm(null)} />
              <Button label={busy ? 'Saving…' : 'Save expense'} variant="primary" isDisabled={busy || uploading || !form.category_id} onClick={save} />
            </div>
          </div>
        </Dialog>
      ) : null}

      {viewing ? (
        <Dialog isOpen onOpenChange={(open) => (open ? null : setViewing(null))} width={640} padding={0}>
          <div className="staff-modal">
            <h2>Expense receipt</h2>
            <p className="modal-sub">{viewing.description}</p>
            {viewing.receipt_signed_url ? (
              viewing.receipt_signed_url.toLowerCase().includes('.pdf') ? (
                <div>
                  <p className="form-note">PDF receipt. Use the button below to open it in a new tab.</p>
                  <Button label="Open PDF" variant="primary" href={viewing.receipt_signed_url} target="_blank" rel="noopener noreferrer" />
                </div>
              ) : (
                <img src={viewing.receipt_signed_url} alt={`Receipt for ${viewing.description}`} style={{width: '100%', borderRadius: 8, border: '1px solid var(--cb-line)'}} />
              )
            ) : (
              <p className="form-note">No preview available.</p>
            )}
            <div className="modal-footer">
              <Button label="Close" variant="secondary" onClick={() => setViewing(null)} />
            </div>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
