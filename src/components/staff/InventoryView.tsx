'use client';

import {useMemo, useState} from 'react';
import {useRouter} from 'next/navigation';
import {AlertTriangle, Boxes, PackagePlus, Pencil, Plus, Search, SlidersHorizontal, Trash2} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import type {Profile, WorkspaceData} from '@/lib/staff-types';
import type {InventoryItem, MovementType} from '@/lib/types';
import {formatDate, formatTime} from '@/lib/utils';
import {adjustStockAction, deleteInventoryItemAction, saveInventoryItemAction} from '@/app/actions/inventory';
import {EmptyState, MetricCard, useRealtimeRefresh} from './ui';

interface ItemForm {
  id?: string;
  name: string;
  category: string;
  unit: string;
  low_stock_threshold: string;
}

interface AdjustForm {
  item: InventoryItem;
  movement_type: MovementType;
  quantity: string;
  note: string;
}

export function InventoryView({profile, data}: {profile: Profile; data: WorkspaceData}) {
  const router = useRouter();
  const toast = useToast();
  useRealtimeRefresh(['inventory_items']);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [itemForm, setItemForm] = useState<ItemForm | null>(null);
  const [adjustForm, setAdjustForm] = useState<AdjustForm | null>(null);
  const [busy, setBusy] = useState(false);

  const categories = useMemo(() => Array.from(new Set(data.inventory.map((i) => i.category))).sort(), [data.inventory]);
  const lowStock = data.inventory.filter((i) => i.is_active && Number(i.current_stock) <= Number(i.low_stock_threshold));
  const outOfStock = data.inventory.filter((i) => Number(i.current_stock) <= 0);
  const totalValueUnits = data.inventory.reduce((s, i) => s + Number(i.current_stock), 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.inventory.filter((i) => {
      if (categoryFilter !== 'all' && i.category !== categoryFilter) return false;
      if (q && !`${i.name} ${i.category} ${i.unit}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data.inventory, search, categoryFilter]);

  async function saveItem() {
    if (!itemForm) return;
    setBusy(true);
    const result = await saveInventoryItemAction({
      id: itemForm.id,
      name: itemForm.name.trim(),
      category: itemForm.category.trim(),
      unit: itemForm.unit.trim(),
      low_stock_threshold: Number(itemForm.low_stock_threshold),
    });
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not save the item.', type: 'error'});
      return;
    }
    toast({body: result.message ?? 'Inventory item saved. New items start at 0 stock — add stock next.', type: 'info'});
    setItemForm(null);
    router.refresh();
  }

  async function adjust() {
    if (!adjustForm) return;
    setBusy(true);
    const result = await adjustStockAction({
      item_id: adjustForm.item.id,
      movement_type: adjustForm.movement_type,
      quantity: Number(adjustForm.quantity),
      note: adjustForm.note.trim() || undefined,
    });
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not adjust stock.', type: 'error'});
      return;
    }
    toast({body: result.message ?? 'Stock updated.', type: 'info'});
    setAdjustForm(null);
    router.refresh();
  }

  async function removeItem(item: InventoryItem) {
    if (!window.confirm(`Delete ${item.name}? Linked menu items will lose their stock link. This cannot be undone.`)) return;
    setBusy(true);
    const result = await deleteInventoryItemAction(item.id);
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not delete the item.', type: 'error'});
      return;
    }
    toast({body: result.message ?? 'Item deleted.', type: 'info'});
    router.refresh();
  }

  const isOwner = profile.role === 'owner';

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="eyebrow">Stock room</span>
          <h1>Inventory</h1>
          <p>Track beans, milk, packaging and supplies. Stock is added manually here and deducted automatically when a linked bill is settled.</p>
        </div>
        <div className="page-actions">
          <Button
            label="Add inventory item"
            variant="primary"
            icon={<Plus size={15} />}
            onClick={() => setItemForm({name: '', category: '', unit: 'kg', low_stock_threshold: '0'})}
          />
        </div>
      </div>

      <div className="metric-grid">
        <MetricCard label="Tracked items" value={data.inventory.length} sub={`${categories.length} categories`} icon={<Boxes size={13} />} />
        <MetricCard label="Low stock alerts" value={lowStock.length} sub="At or below threshold" tone={lowStock.length ? 'orange' : 'light'} icon={<AlertTriangle size={13} />} />
        <MetricCard label="Out of stock" value={outOfStock.length} sub="Needs restocking now" tone={outOfStock.length ? 'dark' : 'light'} />
        <MetricCard label="Total units on hand" value={Number(totalValueUnits.toFixed(2))} sub="Across all tracked items" icon={<PackagePlus size={13} />} />
      </div>

      <div className="panel section-gap">
        <div className="panel-head">
          <div>
            <h2>Stock levels</h2>
            <p>Seeded placeholder items start at 0 stock. Add real stock as it arrives.</p>
          </div>
          <div className="toolbar-filters">
            <div style={{minWidth: 230}}>
              <TextInput
                label="Search inventory"
                isLabelHidden
                type="search"
                value={search}
                onChange={setSearch}
                placeholder="Search item, category or unit…"
                startIcon={<Search size={15} />}
                hasClear
                width="100%"
              />
            </div>
            <Selector
              label="Category"
              isLabelHidden
              value={categoryFilter}
              onChange={setCategoryFilter}
              width={170}
              options={[{value: 'all', label: 'All categories'}, ...categories.map((c) => ({value: c, label: c}))]}
            />
          </div>
        </div>

        {!data.inventory.length ? (
          <EmptyState
            title="No inventory items yet"
            description="Add the ingredients and supplies you want to track, then record stock additions."
            figure="basket"
            action={<Button label="Add first item" variant="primary" icon={<Plus size={15} />} onClick={() => setItemForm({name: '', category: '', unit: 'kg', low_stock_threshold: '0'})} />}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No items match your search"
            description="Try a different name or category."
            figure="query"
            action={
              <Button
                label="Clear filters"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('all');
                }}
              />
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="cb-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Category</th>
                  <th className="num">Current stock</th>
                  <th>Level</th>
                  <th className="num">Low-stock threshold</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const stock = Number(item.current_stock);
                  const threshold = Number(item.low_stock_threshold);
                  const low = stock <= threshold;
                  const pct = threshold > 0 ? Math.min(100, (stock / (threshold * 3)) * 100) : stock > 0 ? 100 : 0;
                  return (
                    <tr key={item.id} style={{opacity: item.is_active ? 1 : 0.55}}>
                      <td>
                        <span className="strong">{item.name}</span>
                        {!item.is_active ? <span className="sub">Inactive</span> : null}
                      </td>
                      <td>{item.category}</td>
                      <td className="num strong">
                        {stock} {item.unit}
                      </td>
                      <td style={{minWidth: 110}}>
                        <div className={`stock-bar ${low ? 'is-low' : ''}`} style={{width: 96}}>
                          <span style={{width: `${pct}%`}} />
                        </div>
                      </td>
                      <td className="num">
                        {threshold} {item.unit}
                      </td>
                      <td>
                        {stock <= 0 ? <span className="pill pill-red">Out of stock</span> : low ? <span className="pill pill-orange">Low stock</span> : <span className="pill pill-green">In stock</span>}
                      </td>
                      <td>
                        <div className="actions">
                          <Button
                            label="Adjust"
                            variant="secondary"
                            size="sm"
                            icon={<SlidersHorizontal size={13} />}
                            onClick={() => setAdjustForm({item, movement_type: 'addition', quantity: '', note: ''})}
                          />
                          <Button
                            label="Edit"
                            variant="ghost"
                            size="sm"
                            icon={<Pencil size={13} />}
                            onClick={() =>
                              setItemForm({
                                id: item.id,
                                name: item.name,
                                category: item.category,
                                unit: item.unit,
                                low_stock_threshold: String(item.low_stock_threshold),
                              })
                            }
                          />
                          {isOwner ? <Button label="Delete" variant="ghost" size="sm" icon={<Trash2 size={13} />} onClick={() => removeItem(item)} /> : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="panel section-gap">
        <div className="panel-head">
          <div>
            <h2>Inventory history</h2>
            <p>Latest 200 stock movements, including automatic deductions from settled bills.</p>
          </div>
          <span className="pill pill-neutral">{data.movements.length} movements</span>
        </div>
        {data.movements.length ? (
          <div className="table-wrap">
            <table className="cb-table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Item</th>
                  <th>Movement</th>
                  <th className="num">Quantity</th>
                  <th>Note</th>
                  <th>By</th>
                </tr>
              </thead>
              <tbody>
                {data.movements.map((m) => (
                  <tr key={m.id}>
                    <td className="nowrap">
                      {formatDate(m.created_at)}
                      <span className="sub">{formatTime(m.created_at)}</span>
                    </td>
                    <td className="strong">{m.inventory_items?.name ?? 'Item'}</td>
                    <td>
                      <span className={`pill ${m.movement_type === 'addition' ? 'pill-green' : m.movement_type === 'deduction' ? 'pill-orange' : 'pill-red'}`}>
                        {m.movement_type}
                      </span>
                    </td>
                    <td className="num strong">
                      {m.movement_type === 'addition' ? '+' : '−'}
                      {Number(m.quantity)} {m.inventory_items?.unit ?? ''}
                    </td>
                    <td>{m.note || '—'}</td>
                    <td>{m.profiles?.full_name ?? 'System'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No stock movements yet" description="Add stock or settle an order linked to inventory to see movement history." figure="drawer" />
        )}
      </div>

      {itemForm ? (
        <Dialog
          isOpen
          onOpenChange={(open) => {
            if (!open) setItemForm(null);
          }}
          width={470}
          padding={0}
        >
          <div className="staff-modal">
            <h2>{itemForm.id ? 'Edit inventory item' : 'Add inventory item'}</h2>
            <p className="modal-sub">New items start with zero stock. Record an addition after saving.</p>
            <div className="form-grid">
              <TextInput label="Item name" value={itemForm.name} onChange={(v) => setItemForm({...itemForm, name: v.slice(0, 100)})} placeholder="Coffee beans, Whole milk…" isRequired width="100%" />
              <TextInput label="Category" value={itemForm.category} onChange={(v) => setItemForm({...itemForm, category: v.slice(0, 60)})} placeholder="Beans, Dairy, Packaging…" isRequired width="100%" />
              <TextInput label="Unit" value={itemForm.unit} onChange={(v) => setItemForm({...itemForm, unit: v.slice(0, 20)})} placeholder="kg, L, pcs" isRequired width="100%" />
              <TextInput
                label="Low-stock threshold"
                type="text"
                value={itemForm.low_stock_threshold}
                onChange={(v) => setItemForm({...itemForm, low_stock_threshold: v})}
                inputMode="decimal"
                isRequired
                width="100%"
              />
            </div>
            <div className="modal-footer">
              <Button label="Cancel" variant="secondary" onClick={() => setItemForm(null)} />
              <Button label={busy ? 'Saving…' : 'Save item'} variant="primary" isDisabled={busy} onClick={saveItem} />
            </div>
          </div>
        </Dialog>
      ) : null}

      {adjustForm ? (
        <Dialog
          isOpen
          onOpenChange={(open) => {
            if (!open) setAdjustForm(null);
          }}
          width={470}
          padding={0}
        >
          <div className="staff-modal">
            <h2>Adjust stock · {adjustForm.item.name}</h2>
            <p className="modal-sub">
              Current stock: <strong>{Number(adjustForm.item.current_stock)} {adjustForm.item.unit}</strong>. Stock changes are saved through the database transaction and recorded in history.
            </p>
            <div className="form-grid">
              <Selector
                label="Movement type"
                value={adjustForm.movement_type}
                onChange={(v) => setAdjustForm({...adjustForm, movement_type: (v as MovementType) ?? 'addition'})}
                options={[
                  {value: 'addition', label: 'Addition — new stock received'},
                  {value: 'deduction', label: 'Deduction — used / removed'},
                  {value: 'waste', label: 'Waste — spoiled / spilled'},
                ]}
                width="100%"
              />
              <TextInput
                label={`Quantity (${adjustForm.item.unit})`}
                type="text"
                value={adjustForm.quantity}
                onChange={(v) => setAdjustForm({...adjustForm, quantity: v})}
                placeholder="0"
                inputMode="decimal"
                isRequired
                width="100%"
              />
            </div>
            <div style={{marginTop: 12}}>
              <TextArea
                label="Note (optional)"
                value={adjustForm.note}
                onChange={(v) => setAdjustForm({...adjustForm, note: v.slice(0, 300)})}
                placeholder="Supplier delivery, daily usage, damaged packet…"
                rows={2}
                width="100%"
              />
            </div>
            <div className="modal-footer">
              <Button label="Cancel" variant="secondary" onClick={() => setAdjustForm(null)} />
              <Button
                label={busy ? 'Updating stock…' : adjustForm.movement_type === 'addition' ? 'Add to stock' : 'Remove from stock'}
                variant={adjustForm.movement_type === 'addition' ? 'primary' : 'destructive'}
                isDisabled={busy || !adjustForm.quantity || Number(adjustForm.quantity) <= 0}
                onClick={adjust}
              />
            </div>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
