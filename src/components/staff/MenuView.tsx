'use client';

import {useMemo, useState} from 'react';
import {useRouter} from 'next/navigation';
import {FolderPlus, Pencil, Plus, Search, Star, Trash2, X} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import type {WorkspaceData} from '@/lib/staff-types';
import type {MenuItem} from '@/lib/types';
import {inr} from '@/lib/utils';
import {deleteCategoryAction, deleteMenuItemAction, saveCategoryAction, saveMenuItemAction, toggleMenuItemAction} from '@/app/actions/menu';
import {EmptyState, useRealtimeRefresh} from './ui';

interface VariantRow {
  name: string;
  price_delta: string;
  is_default: boolean;
}

interface AddonRow {
  name: string;
  price: string;
}

interface ItemForm {
  id?: string;
  name: string;
  category_id: string;
  description: string;
  price: string;
  image_url: string;
  is_veg: boolean;
  is_available: boolean;
  is_featured: boolean;
  is_placeholder: boolean;
  inventory_item_id: string;
  inventory_per_unit: string;
  variants: VariantRow[];
  addons: AddonRow[];
}

interface CategoryForm {
  id?: string;
  name: string;
  description: string;
  is_active: boolean;
}

export function MenuView({data}: {data: WorkspaceData}) {
  const router = useRouter();
  const toast = useToast();
  useRealtimeRefresh(['menu_items', 'menu_categories']);
  const [tab, setTab] = useState<'items' | 'categories'>('items');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [itemForm, setItemForm] = useState<ItemForm | null>(null);
  const [categoryForm, setCategoryForm] = useState<CategoryForm | null>(null);
  const [busy, setBusy] = useState(false);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.items.filter((item) => {
      if (categoryFilter !== 'all' && item.category_id !== categoryFilter) return false;
      if (q && !`${item.name} ${item.description ?? ''} ${item.category?.name ?? ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data.items, search, categoryFilter]);

  function openNewItem() {
    setItemForm({
      name: '',
      category_id: data.categories[0]?.id ?? '',
      description: '',
      price: '',
      image_url: '',
      is_veg: true,
      is_available: true,
      is_featured: false,
      is_placeholder: false,
      inventory_item_id: '',
      inventory_per_unit: '0',
      variants: [{name: 'Regular', price_delta: '0', is_default: true}],
      addons: [],
    });
  }

  function openEditItem(item: MenuItem) {
    setItemForm({
      id: item.id,
      name: item.name,
      category_id: item.category_id,
      description: item.description ?? '',
      price: String(item.price),
      image_url: item.image_url ?? '',
      is_veg: item.is_veg,
      is_available: item.is_available,
      is_featured: item.is_featured,
      is_placeholder: item.is_placeholder,
      inventory_item_id: item.inventory_item_id ?? '',
      inventory_per_unit: String(item.inventory_per_unit ?? 0),
      variants: item.variants.length
        ? item.variants.map((v) => ({name: v.name, price_delta: String(v.price_delta), is_default: v.is_default}))
        : [{name: 'Regular', price_delta: '0', is_default: true}],
      addons: item.addons.map((a) => ({name: a.name, price: String(a.price)})),
    });
  }

  async function saveItem() {
    if (!itemForm) return;
    if (!itemForm.category_id) {
      toast({body: 'Create a menu category first.', type: 'error'});
      return;
    }
    setBusy(true);
    const cleanVariants = itemForm.variants
      .filter((v) => v.name.trim())
      .map((v, i) => ({name: v.name.trim(), price_delta: Number(v.price_delta) || 0, is_default: i === 0 ? true : v.is_default}));
    const result = await saveMenuItemAction({
      id: itemForm.id,
      name: itemForm.name.trim(),
      category_id: itemForm.category_id,
      description: itemForm.description.trim() || undefined,
      price: Number(itemForm.price),
      image_url: itemForm.image_url.trim() || undefined,
      is_veg: itemForm.is_veg,
      is_available: itemForm.is_available,
      is_featured: itemForm.is_featured,
      is_placeholder: itemForm.is_placeholder,
      inventory_item_id: itemForm.inventory_item_id || null,
      inventory_per_unit: Number(itemForm.inventory_per_unit) || 0,
      variants: cleanVariants.length ? cleanVariants : [{name: 'Regular', price_delta: 0, is_default: true}],
      addons: itemForm.addons
        .filter((a) => a.name.trim())
        .map((a) => ({name: a.name.trim(), price: Number(a.price) || 0})),
    });
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not save the menu item.', type: 'error'});
      return;
    }
    toast({body: result.message ?? 'Menu item saved and published to the website.', type: 'info'});
    setItemForm(null);
    router.refresh();
  }

  async function toggleItem(item: MenuItem, field: 'is_available' | 'is_featured') {
    setBusy(true);
    const next = field === 'is_available' ? !item.is_available : !item.is_featured;
    const result = await toggleMenuItemAction(item.id, next, field);
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not update the item.', type: 'error'});
      return;
    }
    toast({body: field === 'is_available' ? `${item.name} is now ${next ? 'available' : 'unavailable'}.` : `${item.name} ${next ? 'marked as featured' : 'removed from featured'}.`, type: 'info'});
    router.refresh();
  }

  async function removeItem(item: MenuItem) {
    if (!window.confirm(`Delete "${item.name}" from the menu? This cannot be undone.`)) return;
    setBusy(true);
    const result = await deleteMenuItemAction(item.id);
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not delete the item.', type: 'error'});
      return;
    }
    toast({body: result.message ?? 'Menu item deleted.', type: 'info'});
    router.refresh();
  }

  async function saveCategory() {
    if (!categoryForm) return;
    setBusy(true);
    const result = await saveCategoryAction({
      id: categoryForm.id,
      name: categoryForm.name.trim(),
      description: categoryForm.description.trim() || undefined,
      is_active: categoryForm.is_active,
    });
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not save the category.', type: 'error'});
      return;
    }
    toast({body: result.message ?? 'Category saved.', type: 'info'});
    setCategoryForm(null);
    router.refresh();
  }

  async function removeCategory(id: string, name: string) {
    if (!window.confirm(`Delete category "${name}"? Only empty categories can be deleted.`)) return;
    setBusy(true);
    const result = await deleteCategoryAction(id);
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not delete the category.', type: 'error'});
      return;
    }
    toast({body: result.message ?? 'Category deleted.', type: 'info'});
    router.refresh();
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="eyebrow">Menu engineering</span>
          <h1>Menu</h1>
          <p>Changes here publish straight to the public website, cashier POS and waiter app. Mark items unavailable to hide them from ordering without deleting them.</p>
        </div>
        <div className="page-actions">
          <div className="cb-segmented" role="tablist" aria-label="Menu sections">
            <button type="button" role="tab" aria-selected={tab === 'items'} className={tab === 'items' ? 'is-active' : ''} onClick={() => setTab('items')}>
              Items ({data.items.length})
            </button>
            <button type="button" role="tab" aria-selected={tab === 'categories'} className={tab === 'categories' ? 'is-active' : ''} onClick={() => setTab('categories')}>
              Categories ({data.categories.length})
            </button>
          </div>
          {tab === 'items' ? (
            <Button label="Add item" variant="primary" icon={<Plus size={15} />} isDisabled={!data.categories.length} onClick={openNewItem} />
          ) : (
            <Button label="Add category" variant="primary" icon={<FolderPlus size={15} />} onClick={() => setCategoryForm({name: '', description: '', is_active: true})} />
          )}
        </div>
      </div>

      {tab === 'items' ? (
        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>Menu items</h2>
              <p>Prices in INR. Variants add to the base price; add-ons are charged once per unit.</p>
            </div>
            <div className="toolbar-filters">
              <div style={{minWidth: 210}}>
                <TextInput
                  label="Search menu"
                  isLabelHidden
                  type="search"
                  value={search}
                  onChange={setSearch}
                  placeholder="Search items…"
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
                options={[{value: 'all', label: 'All categories'}, ...data.categories.map((c) => ({value: c.id, label: c.name}))]}
              />
            </div>
          </div>

          {!data.items.length ? (
            <EmptyState
              title="Your menu is empty"
              description={data.categories.length ? 'Add your first item to publish it on the website and make it orderable.' : 'Create a category first, then add menu items.'}
              figure="basket"
              action={
                data.categories.length ? (
                  <Button label="Add first item" variant="primary" icon={<Plus size={15} />} onClick={openNewItem} />
                ) : (
                  <Button label="Add a category" variant="primary" icon={<FolderPlus size={15} />} onClick={() => setCategoryForm({name: '', description: '', is_active: true})} />
                )
              }
            />
          ) : filteredItems.length === 0 ? (
            <EmptyState
              title="No menu items match"
              description="Try a different search or category."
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
                    <th className="num">Price</th>
                    <th>Options</th>
                    <th>Availability</th>
                    <th>Featured</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className="media-admin-row">
                          <img className="thumb-sm" src={item.image_url || '/images/coffee-cup.jpg'} alt="" loading="lazy" />
                          <div className="grow">
                            <strong>
                              {item.name} {item.is_veg ? <span className="veg-mark" title="Vegetarian" /> : <span className="nonveg-mark" title="Non-vegetarian" />}
                            </strong>
                            <small>{item.description || 'No description yet'}</small>
                            {item.is_placeholder ? <span className="pill pill-warning" style={{marginTop: 4}}>Placeholder</span> : null}
                          </div>
                        </div>
                      </td>
                      <td>{item.category?.name ?? '—'}</td>
                      <td className="num strong">{inr(item.price)}</td>
                      <td style={{fontSize: 11.5, color: 'var(--cb-muted)'}}>
                        {item.variants.length} variant{item.variants.length === 1 ? '' : 's'} · {item.addons.length} add-on{item.addons.length === 1 ? '' : 's'}
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`pill ${item.is_available ? 'pill-green' : 'pill-red'}`}
                          style={{border: 0, cursor: 'pointer'}}
                          disabled={busy}
                          onClick={() => toggleItem(item, 'is_available')}
                          title="Toggle availability"
                        >
                          {item.is_available ? 'Available' : 'Unavailable'}
                        </button>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`pill ${item.is_featured ? 'pill-orange' : 'pill-neutral'}`}
                          style={{border: 0, cursor: 'pointer'}}
                          disabled={busy}
                          onClick={() => toggleItem(item, 'is_featured')}
                          title="Toggle featured"
                        >
                          <Star size={11} /> {item.is_featured ? 'Featured' : 'Standard'}
                        </button>
                      </td>
                      <td>
                        <div className="actions">
                          <Button label="Edit" variant="secondary" size="sm" icon={<Pencil size={13} />} onClick={() => openEditItem(item)} />
                          <Button label="Delete" variant="ghost" size="sm" icon={<Trash2 size={13} />} isDisabled={busy} onClick={() => removeItem(item)} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="panel-foot">
            The seeded menu, prices and photos are placeholder content until the owner replaces them with the café&apos;s verified menu. Use the Placeholder switch in the item editor after replacing each item.
          </div>
        </div>
      ) : (
        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>Menu categories</h2>
              <p>Categories order the menu filters on the website, POS and waiter app.</p>
            </div>
          </div>
          {!data.categories.length ? (
            <EmptyState
              title="No categories yet"
              description="Create categories such as Hot Coffee, Cold Coffee, Sandwiches and Desserts."
              figure="drawer"
              action={<Button label="Add category" variant="primary" icon={<FolderPlus size={15} />} onClick={() => setCategoryForm({name: '', description: '', is_active: true})} />}
            />
          ) : (
            <div className="table-wrap">
              <table className="cb-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Description</th>
                    <th className="num">Items</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data.categories.map((c) => {
                    const count = data.items.filter((i) => i.category_id === c.id).length;
                    return (
                      <tr key={c.id}>
                        <td className="strong">{c.name}</td>
                        <td>{c.description || '—'}</td>
                        <td className="num">{count}</td>
                        <td>{c.is_active ? <span className="pill pill-green">Active</span> : <span className="pill pill-neutral">Hidden</span>}</td>
                        <td>
                          <div className="actions">
                            <Button
                              label="Edit"
                              variant="secondary"
                              size="sm"
                              icon={<Pencil size={13} />}
                              onClick={() => setCategoryForm({id: c.id, name: c.name, description: c.description ?? '', is_active: c.is_active})}
                            />
                            <Button label="Delete" variant="ghost" size="sm" icon={<Trash2 size={13} />} isDisabled={busy || count > 0} onClick={() => removeCategory(c.id, c.name)} />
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
      )}

      {itemForm ? (
        <Dialog
          isOpen
          onOpenChange={(open) => {
            if (!open) setItemForm(null);
          }}
          width={680}
          padding={0}
          maxHeight="94dvh"
        >
          <div className="staff-modal">
            <h2>{itemForm.id ? 'Edit menu item' : 'Add menu item'}</h2>
            <p className="modal-sub">Saved changes appear on the public website immediately (cached pages revalidate on save).</p>

            <div className="form-grid">
              <TextInput label="Item name" value={itemForm.name} onChange={(v) => setItemForm({...itemForm, name: v.slice(0, 100)})} isRequired width="100%" />
              <Selector
                label="Category"
                value={itemForm.category_id}
                onChange={(v) => setItemForm({...itemForm, category_id: v ?? ''})}
                options={data.categories.map((c) => ({value: c.id, label: c.name}))}
                isRequired
                width="100%"
              />
              <TextInput
                label="Base price (₹)"
                type="text"
                value={itemForm.price}
                onChange={(v) => setItemForm({...itemForm, price: v})}
                inputMode="decimal"
                isRequired
                width="100%"
              />
              <TextInput
                label="Image URL"
                value={itemForm.image_url}
                onChange={(v) => setItemForm({...itemForm, image_url: v.slice(0, 500)})}
                placeholder="/images/coffee-cup.jpg or https://…"
                width="100%"
              />
            </div>

            <div style={{marginTop: 12}}>
              <TextArea
                label="Description"
                value={itemForm.description}
                onChange={(v) => setItemForm({...itemForm, description: v.slice(0, 600)})}
                rows={2}
                placeholder="Short, appetising description shown on the menu."
                width="100%"
              />
            </div>

            <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginTop: 12}}>
              <Switch label="Vegetarian" value={itemForm.is_veg} onChange={(checked) => setItemForm({...itemForm, is_veg: checked})} />
              <Switch label="Available to order" value={itemForm.is_available} onChange={(checked) => setItemForm({...itemForm, is_available: checked})} />
              <Switch label="Featured item" value={itemForm.is_featured} onChange={(checked) => setItemForm({...itemForm, is_featured: checked})} />
              <Switch label="Placeholder content" value={itemForm.is_placeholder} onChange={(checked) => setItemForm({...itemForm, is_placeholder: checked})} />
            </div>

            <div className="form-grid" style={{marginTop: 12}}>
              <Selector
                label="Linked inventory item (optional)"
                value={itemForm.inventory_item_id}
                onChange={(v) => setItemForm({...itemForm, inventory_item_id: v ?? ''})}
                options={[
                  {value: '', label: 'No stock deduction'},
                  ...data.inventory.map((i) => ({value: i.id, label: `${i.name} (${i.unit})`})),
                ]}
                width="100%"
              />
              <TextInput
                label={`Stock deducted per unit sold${itemForm.inventory_item_id ? ` (${data.inventory.find((i) => i.id === itemForm.inventory_item_id)?.unit ?? 'unit'})` : ''}`}
                type="text"
                value={itemForm.inventory_per_unit}
                onChange={(v) => setItemForm({...itemForm, inventory_per_unit: v})}
                inputMode="decimal"
                isDisabled={!itemForm.inventory_item_id}
                width="100%"
              />
            </div>
            <p className="form-note">When a bill is settled, the linked inventory item is reduced by quantity × this amount inside the same database transaction.</p>

            <div style={{marginTop: 16}}>
              <div className="flex items-center justify-between gap-2" style={{marginBottom: 8}}>
                <div>
                  <strong style={{fontFamily: 'var(--cb-display)', fontSize: 14}}>Variants / sizes</strong>
                  <div className="form-note" style={{margin: 0}}>The first row is the default variant. Price is added to the base price.</div>
                </div>
                <Button
                  label="Add variant"
                  variant="secondary"
                  size="sm"
                  icon={<Plus size={13} />}
                  onClick={() => setItemForm({...itemForm, variants: [...itemForm.variants.map((v) => ({...v, is_default: false})), {name: '', price_delta: '0', is_default: false}]})}
                />
              </div>
              <div style={{display: 'grid', gap: 8}}>
                {itemForm.variants.map((variant, index) => (
                  <div key={index} style={{display: 'grid', gridTemplateColumns: '1fr 120px auto auto', gap: 8, alignItems: 'center'}}>
                    <TextInput
                      label={`Variant ${index + 1} name`}
                      isLabelHidden
                      value={variant.name}
                      onChange={(v) => {
                        const next = [...itemForm.variants];
                        next[index] = {...variant, name: v.slice(0, 60)};
                        setItemForm({...itemForm, variants: next});
                      }}
                      placeholder={index === 0 ? 'Regular' : 'Large'}
                      width="100%"
                    />
                    <TextInput
                      label={`Variant ${index + 1} price difference`}
                      isLabelHidden
                      type="text"
                      value={variant.price_delta}
                      onChange={(v) => {
                        const next = [...itemForm.variants];
                        next[index] = {...variant, price_delta: v};
                        setItemForm({...itemForm, variants: next});
                      }}
                      placeholder="+₹"
                      inputMode="decimal"
                      width="100%"
                    />
                    <label style={{fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap'}}>
                      <input
                        type="radio"
                        name="default-variant"
                        checked={index === 0 ? true : variant.is_default}
                        onChange={() => setItemForm({...itemForm, variants: itemForm.variants.map((v, i) => ({...v, is_default: i === index}))})}
                      />
                      Default
                    </label>
                    <button
                      type="button"
                      className="cart-item-remove"
                      aria-label={`Remove variant ${index + 1}`}
                      disabled={itemForm.variants.length <= 1}
                      onClick={() => {
                        const next = itemForm.variants.filter((_, i) => i !== index).map((v, i) => ({...v, is_default: i === 0}));
                        setItemForm({...itemForm, variants: next});
                      }}
                    >
                      <X size={15} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div style={{marginTop: 16}}>
              <div className="flex items-center justify-between gap-2" style={{marginBottom: 8}}>
                <div>
                  <strong style={{fontFamily: 'var(--cb-display)', fontSize: 14}}>Add-ons</strong>
                  <div className="form-note" style={{margin: 0}}>Optional extras charged once per unit.</div>
                </div>
                <Button label="Add add-on" variant="secondary" size="sm" icon={<Plus size={13} />} onClick={() => setItemForm({...itemForm, addons: [...itemForm.addons, {name: '', price: '0'}]})} />
              </div>
              {itemForm.addons.length === 0 ? (
                <div className="form-note" style={{margin: 0}}>No add-ons yet.</div>
              ) : (
                <div style={{display: 'grid', gap: 8}}>
                  {itemForm.addons.map((addon, index) => (
                    <div key={index} style={{display: 'grid', gridTemplateColumns: '1fr 120px auto', gap: 8, alignItems: 'center'}}>
                      <TextInput
                        label={`Add-on ${index + 1} name`}
                        isLabelHidden
                        value={addon.name}
                        onChange={(v) => {
                          const next = [...itemForm.addons];
                          next[index] = {...addon, name: v.slice(0, 60)};
                          setItemForm({...itemForm, addons: next});
                        }}
                        placeholder="Extra shot, Oat milk…"
                        width="100%"
                      />
                      <TextInput
                        label={`Add-on ${index + 1} price`}
                        isLabelHidden
                        type="text"
                        value={addon.price}
                        onChange={(v) => {
                          const next = [...itemForm.addons];
                          next[index] = {...addon, price: v};
                          setItemForm({...itemForm, addons: next});
                        }}
                        placeholder="₹"
                        inputMode="decimal"
                        width="100%"
                      />
                      <button type="button" className="cart-item-remove" aria-label={`Remove add-on ${index + 1}`} onClick={() => setItemForm({...itemForm, addons: itemForm.addons.filter((_, i) => i !== index)})}>
                        <X size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="modal-footer">
              <Button label="Cancel" variant="secondary" onClick={() => setItemForm(null)} />
              <Button label={busy ? 'Saving…' : itemForm.id ? 'Save changes' : 'Add item'} variant="primary" isDisabled={busy} onClick={saveItem} />
            </div>
          </div>
        </Dialog>
      ) : null}

      {categoryForm ? (
        <Dialog
          isOpen
          onOpenChange={(open) => {
            if (!open) setCategoryForm(null);
          }}
          width={450}
          padding={0}
        >
          <div className="staff-modal">
            <h2>{categoryForm.id ? 'Edit category' : 'Add category'}</h2>
            <p className="modal-sub">Inactive categories are hidden from the public menu and ordering screens.</p>
            <TextInput label="Category name" value={categoryForm.name} onChange={(v) => setCategoryForm({...categoryForm, name: v.slice(0, 60)})} isRequired width="100%" />
            <div style={{marginTop: 12}}>
              <TextArea label="Description (optional)" value={categoryForm.description} onChange={(v) => setCategoryForm({...categoryForm, description: v.slice(0, 300)})} rows={2} width="100%" />
            </div>
            <div style={{marginTop: 12}}>
              <Switch label="Active (visible)" value={categoryForm.is_active} onChange={(checked) => setCategoryForm({...categoryForm, is_active: checked})} />
            </div>
            <div className="modal-footer">
              <Button label="Cancel" variant="secondary" onClick={() => setCategoryForm(null)} />
              <Button label={busy ? 'Saving…' : 'Save category'} variant="primary" isDisabled={busy} onClick={saveCategory} />
            </div>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
