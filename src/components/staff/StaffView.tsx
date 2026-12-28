'use client';

import {useMemo, useState} from 'react';
import {useRouter} from 'next/navigation';
import {Check, Copy, KeyRound, Search, ShieldCheck, UserPlus, Users, UserX} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import type {Profile, WorkspaceData} from '@/lib/staff-types';
import type {AppRole} from '@/lib/types';
import {ROLE_LABEL, ROLES} from '@/lib/constants';
import {formatDate, initials} from '@/lib/utils';
import {inviteStaffAction, setStaffActiveAction, updateStaffRoleAction} from '@/app/actions/staff';
import {EmptyState, MetricCard, RolePill} from './ui';

function makePassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%';
  const bytes = new Uint32Array(14);
  if (typeof window !== 'undefined' && window.crypto) window.crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 1e9);
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

const ROLE_OPTIONS = ROLES.map((r) => ({value: r, label: ROLE_LABEL[r]}));

export function StaffView({profile, data}: {profile: Profile; data: WorkspaceData}) {
  const router = useRouter();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [invite, setInvite] = useState({full_name: '', email: '', phone: '', role: 'waiter' as AppRole, password: ''});
  const [invited, setInvited] = useState<{name: string; email: string; password: string; role: AppRole} | null>(null);
  const [copied, setCopied] = useState(false);

  const rows = useMemo(() => {
    const byProfile = new Map(data.employees.map((e) => [e.profile_id, e]));
    return data.profiles.map((p) => ({profile: p, employee: byProfile.get(p.id) ?? null}));
  }, [data.profiles, data.employees]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(({profile: p, employee}) => {
      if (!q) return true;
      return `${p.full_name} ${p.email} ${p.phone ?? ''} ${employee?.employee_code ?? ''} ${ROLE_LABEL[p.role]}`.toLowerCase().includes(q);
    });
  }, [rows, search]);

  const stats = useMemo(
    () => ({
      total: data.profiles.length,
      active: data.profiles.filter((p) => p.active).length,
      managers: data.profiles.filter((p) => (p.role === 'manager' || p.role === 'owner') && p.active).length,
      floor: data.profiles.filter((p) => ['cashier', 'waiter', 'kitchen'].includes(p.role) && p.active).length,
    }),
    [data.profiles],
  );

  function openInvite() {
    setInvite({full_name: '', email: '', phone: '', role: 'waiter', password: makePassword()});
    setInvited(null);
    setCopied(false);
    setInviteOpen(true);
  }

  async function submitInvite() {
    setInviting(true);
    const result = await inviteStaffAction(invite);
    setInviting(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not invite the employee.', type: 'error'});
      return;
    }
    setInvited({name: invite.full_name, email: invite.email.toLowerCase(), password: invite.password, role: invite.role});
    toast({body: 'Staff account created.', type: 'info'});
    router.refresh();
  }

  async function changeRole(target: Profile, role: AppRole) {
    if (role === target.role) return;
    if (!window.confirm(`Change ${target.full_name}'s role from ${ROLE_LABEL[target.role]} to ${ROLE_LABEL[role]}?`)) return;
    setBusyId(target.id);
    const result = await updateStaffRoleAction({profile_id: target.id, role});
    setBusyId(null);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not change the role.', type: 'error'});
      return;
    }
    toast({body: result.message ?? 'Role updated.', type: 'info'});
    router.refresh();
  }

  async function toggleActive(target: Profile) {
    const next = !target.active;
    if (!next && !window.confirm(`Deactivate ${target.full_name}? They will be signed out and blocked from signing in.`)) return;
    setBusyId(target.id);
    const result = await setStaffActiveAction({profile_id: target.id, active: next});
    setBusyId(null);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not update the account.', type: 'error'});
      return;
    }
    toast({body: result.message ?? 'Account updated.', type: 'info'});
    router.refresh();
  }

  async function copyCredentials() {
    if (!invited) return;
    const text = `THE COFFEE BEAN staff login\nURL: ${window.location.origin}/staff/login\nEmail: ${invited.email}\nTemporary password: ${invited.password}\nRole: ${ROLE_LABEL[invited.role]}\nPlease change this password after your first sign-in.`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast({body: 'Login details copied to clipboard.', type: 'info'});
    } catch {
      toast({body: 'Copy failed. Select and copy the details manually.', type: 'error'});
    }
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="eyebrow">Team &amp; access</span>
          <h1>Staff</h1>
          <p>Create employee accounts, assign one of five roles, and deactivate people who leave. Roles are enforced by Postgres RLS and server checks, not just the UI.</p>
        </div>
        <div className="page-actions">
          <Button label="Create employee account" variant="primary" icon={<UserPlus size={15} />} onClick={openInvite} />
        </div>
      </div>

      <div className="metric-grid">
        <MetricCard label="Team members" value={stats.total} sub="Accounts in this café" icon={<Users size={13} />} />
        <MetricCard label="Active accounts" value={stats.active} sub={`${stats.total - stats.active} deactivated`} tone="orange" icon={<Check size={13} />} />
        <MetricCard label="Owners & managers" value={stats.managers} sub="Full operational access" icon={<ShieldCheck size={13} />} />
        <MetricCard label="Floor & kitchen team" value={stats.floor} sub="Cashier, waiter, kitchen" tone="dark" />
      </div>

      <div className="panel section-gap">
        <div className="panel-head">
          <div>
            <h2>Employee accounts</h2>
            <p>There is no public sign-up. Every account is created here by the owner, or with the owner provisioning script.</p>
          </div>
          <div style={{minWidth: 240, maxWidth: '100%'}}>
            <TextInput
              label="Search staff"
              isLabelHidden
              type="search"
              value={search}
              onChange={setSearch}
              placeholder="Name, email, code or role…"
              startIcon={<Search size={15} />}
              hasClear
              width="100%"
            />
          </div>
        </div>

        {!rows.length ? (
          <EmptyState
            title="No employee accounts yet"
            description="Create the first employee account with the button above. Owners can also be provisioned with the scripts/create-owner.mjs script."
            figure="lockers"
            action={<Button label="Create employee account" variant="primary" icon={<UserPlus size={15} />} onClick={openInvite} />}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No staff match that search"
            description="Try a different name, email or role."
            figure="query"
            action={<Button label="Clear search" variant="secondary" size="sm" onClick={() => setSearch('')} />}
          />
        ) : (
          <div className="table-wrap">
            <table className="cb-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Code</th>
                  <th>Role</th>
                  <th>Change role</th>
                  <th>Joined</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map(({profile: p, employee}) => {
                  const isSelf = p.id === profile.id;
                  const busy = busyId === p.id;
                  return (
                    <tr key={p.id} style={{opacity: p.active ? 1 : 0.6}}>
                      <td>
                        <div className="flex items-center gap-2">
                          <span className="staff-avatar">{initials(p.full_name)}</span>
                          <div>
                            <span className="strong">
                              {p.full_name || 'Unnamed employee'} {isSelf ? <span className="pill pill-dark" style={{marginLeft: 4}}>You</span> : null}
                            </span>
                            <span className="sub">{p.email}{p.phone ? ` · ${p.phone}` : ''}</span>
                          </div>
                        </div>
                      </td>
                      <td className="mono">{employee?.employee_code ?? '—'}</td>
                      <td><RolePill role={p.role} /></td>
                      <td style={{minWidth: 150}}>
                        <Selector
                          label={`Role for ${p.full_name}`}
                          isLabelHidden
                          value={p.role}
                          onChange={(v) => {
                            if (v) changeRole(p, v as AppRole);
                          }}
                          options={ROLE_OPTIONS}
                          isDisabled={isSelf || busy}
                          disabledMessage={isSelf ? 'You cannot change your own role.' : undefined}
                          width={150}
                          size="sm"
                        />
                      </td>
                      <td className="nowrap">{employee ? formatDate(employee.joined_on) : formatDate(p.created_at)}</td>
                      <td>{p.active ? <span className="pill pill-green">Active</span> : <span className="pill pill-red">Deactivated</span>}</td>
                      <td>
                        <div className="actions">
                          <Button
                            label={p.active ? 'Deactivate' : 'Activate'}
                            variant={p.active ? 'ghost' : 'primary'}
                            size="sm"
                            icon={p.active ? <UserX size={13} /> : <Check size={13} />}
                            isDisabled={isSelf || busy}
                            tooltip={isSelf ? 'You cannot deactivate your own owner account.' : undefined}
                            onClick={() => toggleActive(p)}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="panel-foot">
          Deactivating an account blocks sign-in immediately (Auth ban + profile flag) and blocks all RLS access. No employee can change their own role or create another owner through the app.
        </div>
      </div>

      {inviteOpen ? (
        <Dialog
          isOpen
          onOpenChange={(open) => {
            if (!open) {
              setInviteOpen(false);
              setInvited(null);
            }
          }}
          width={540}
          padding={0}
          maxHeight="92dvh"
        >
          {invited ? (
            <div className="staff-modal">
              <h2>Employee account created</h2>
              <p className="modal-sub">Share these sign-in details privately with {invited.name}. The temporary password is shown only now.</p>
              <div className="panel" style={{padding: 16, background: '#fcfaf6'}}>
                <div className="kv-list">
                  <div className="kv-row">
                    <span>Login URL</span>
                    <span className="mono">/staff/login</span>
                  </div>
                  <div className="kv-row">
                    <span>Work email</span>
                    <span>{invited.email}</span>
                  </div>
                  <div className="kv-row">
                    <span>Temporary password</span>
                    <span className="mono">{invited.password}</span>
                  </div>
                  <div className="kv-row">
                    <span>Role</span>
                    <span><RolePill role={invited.role} /></span>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <Button label={copied ? 'Copied' : 'Copy login details'} variant="secondary" icon={copied ? <Check size={15} /> : <Copy size={15} />} onClick={copyCredentials} />
                <Button
                  label="Done"
                  variant="primary"
                  onClick={() => {
                    setInvited(null);
                    setInviteOpen(false);
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="staff-modal">
              <h2>Create employee account</h2>
              <p className="modal-sub">The account is created confirmed with the temporary password you set. The employee is signed into their role dashboard automatically after login.</p>
              <div className="form-grid">
                <TextInput label="Full name" value={invite.full_name} onChange={(v) => setInvite({...invite, full_name: v.slice(0, 100)})} isRequired width="100%" />
                <TextInput label="Work email" type="email" value={invite.email} onChange={(v) => setInvite({...invite, email: v})} placeholder="name@example.com" isRequired width="100%" />
                <TextInput label="Phone (optional)" value={invite.phone} onChange={(v) => setInvite({...invite, phone: v.slice(0, 20)})} width="100%" />
                <Selector
                  label="Role"
                  value={invite.role}
                  onChange={(v) => setInvite({...invite, role: (v as AppRole) ?? 'waiter'})}
                  options={ROLE_OPTIONS.map((o) => ({
                    ...o,
                    description:
                      o.value === 'owner'
                        ? 'Full access including staff, settings, gallery and audit logs'
                        : o.value === 'manager'
                          ? 'Daily operations, orders, menu, inventory, reservations, reports'
                          : o.value === 'cashier'
                            ? 'POS billing, orders and own attendance'
                            : o.value === 'waiter'
                              ? 'Mobile tables, orders and own attendance'
                              : 'Kitchen display only',
                  }))}
                  isRequired
                  width="100%"
                />
                <div>
                  <TextInput label="Temporary password" value={invite.password} onChange={(v) => setInvite({...invite, password: v.slice(0, 72)})} isRequired width="100%" />
                </div>
                <div style={{display: 'flex', alignItems: 'flex-end'}}>
                  <Button label="Generate strong password" variant="secondary" icon={<KeyRound size={14} />} onClick={() => setInvite({...invite, password: makePassword()})} width="100%" />
                </div>
              </div>
              <p className="form-note">Password needs at least 10 characters. This uses the Supabase service-role key on the server only; it is never sent to the browser.</p>
              <div className="modal-footer">
                <Button label="Cancel" variant="secondary" onClick={() => setInviteOpen(false)} />
                <Button label={inviting ? 'Creating account…' : 'Create account'} variant="primary" icon={<UserPlus size={15} />} isDisabled={inviting} onClick={submitInvite} />
              </div>
            </div>
          )}
        </Dialog>
      ) : null}
    </div>
  );
}
