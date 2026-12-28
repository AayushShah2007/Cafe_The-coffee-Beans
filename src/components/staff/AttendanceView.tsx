'use client';

import {useMemo, useState, type ComponentProps} from 'react';
import {useRouter} from 'next/navigation';
import {CalendarCheck, Check, Clock, LogOut, Send, Users} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {DateInput} from '@astryxdesign/core/DateInput';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {useToast} from '@astryxdesign/core/Toast';
import type {Profile, WorkspaceData} from '@/lib/staff-types';
import {ROLE_LABEL} from '@/lib/constants';
import {formatDate, formatTime, toLocalISODate} from '@/lib/utils';
import {checkInAction, checkOutAction, requestLeaveAction, reviewLeaveAction} from '@/app/actions/attendance';
import {EmptyState, MetricCard, useRealtimeRefresh} from './ui';

function hoursBetween(a: string | null, b: string | null) {
  if (!a) return null;
  const end = b ? new Date(b).getTime() : Date.now();
  const diff = Math.max(0, end - new Date(a).getTime());
  const h = diff / 3_600_000;
  return `${h.toFixed(1)} h`;
}

export function AttendanceView({profile, data}: {profile: Profile; data: WorkspaceData}) {
  const router = useRouter();
  const toast = useToast();
  useRealtimeRefresh(['attendance']);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<'today' | 'history' | 'leaves'>('today');
  const [employeeFilter, setEmployeeFilter] = useState('all');
  const [leaveStart, setLeaveStart] = useState<string | undefined>(undefined);
  const [leaveEnd, setLeaveEnd] = useState<string | undefined>(undefined);
  const [leaveReason, setLeaveReason] = useState('');

  const today = toLocalISODate();
  const isManager = profile.role === 'owner' || profile.role === 'manager';

  const myEmployee = useMemo(() => data.employees.find((e) => e.profile_id === profile.id) ?? null, [data.employees, profile.id]);
  const todayRow = useMemo(
    () => data.attendance.find((a) => a.work_date === today && (myEmployee ? a.employee_id === myEmployee.id : true)),
    [data.attendance, myEmployee, today],
  );
  const ownAttendance = useMemo(
    () => data.attendance.filter((a) => (myEmployee ? a.employee_id === myEmployee.id : true)),
    [data.attendance, myEmployee],
  );

  const employeeName = (a: {employees?: {profiles?: {full_name?: string} | null; employee_code?: string} | null}) =>
    a.employees?.profiles?.full_name || a.employees?.employee_code || 'Staff member';

  const stats = useMemo(() => {
    const presentToday = data.attendance.filter((a) => a.work_date === today && a.check_in);
    return {
      activeEmployees: data.employees.filter((e) => e.status === 'active').length,
      present: presentToday.length,
      working: presentToday.filter((a) => !a.check_out).length,
      pendingLeaves: data.leaves.filter((l) => l.status === 'pending').length,
    };
  }, [data.attendance, data.employees, data.leaves, today]);

  const history = useMemo(
    () => data.attendance.filter((a) => (employeeFilter === 'all' ? true : a.employee_id === employeeFilter)),
    [data.attendance, employeeFilter],
  );

  async function act(fn: () => Promise<{ok: boolean; error?: string; message?: string}>, fallback: string) {
    setBusy(true);
    const result = await fn();
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Action failed.', type: 'error'});
      return false;
    }
    toast({body: result.message ?? fallback, type: 'info'});
    router.refresh();
    return true;
  }

  async function submitLeave() {
    if (!leaveStart || !leaveEnd || leaveReason.trim().length < 3) {
      toast({body: 'Choose start and end dates and add a short reason.', type: 'error'});
      return;
    }
    const ok = await act(() => requestLeaveAction({start_date: leaveStart, end_date: leaveEnd, reason: leaveReason.trim()}), 'Leave request sent.');
    if (ok) {
      setLeaveStart(undefined);
      setLeaveEnd(undefined);
      setLeaveReason('');
    }
  }

  const selfShiftCard = (
    <div className="panel" style={{marginBottom: 18}}>
      <div className="panel-body">
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, flexWrap: 'wrap'}}>
          <div>
            <div className="card-label">My shift · {formatDate(today)}</div>
            {todayRow?.check_in ? (
              <p style={{margin: 0, fontSize: 13.5}}>
                Checked in at <strong>{formatTime(todayRow.check_in)}</strong>
                {todayRow.check_out ? (
                  <>
                    {' '}· checked out at <strong>{formatTime(todayRow.check_out)}</strong> · {hoursBetween(todayRow.check_in, todayRow.check_out)}
                  </>
                ) : (
                  ' · shift in progress'
                )}
              </p>
            ) : (
              <p style={{margin: 0, fontSize: 13.5, color: 'var(--cb-muted)'}}>You have not checked in today.</p>
            )}
          </div>
          {!todayRow?.check_in ? (
            <Button label="Check in" variant="primary" icon={<Check size={15} />} isDisabled={busy || !myEmployee} onClick={() => act(checkInAction, 'Checked in.')} />
          ) : !todayRow?.check_out ? (
            <Button label="Check out" variant="secondary" icon={<LogOut size={15} />} isDisabled={busy} onClick={() => act(checkOutAction, 'Checked out.')} />
          ) : (
            <span className="pill pill-green">Shift closed</span>
          )}
        </div>
        {!myEmployee ? <p className="form-note" style={{margin: '8px 0 0'}}>No employee record is linked to your login. Ask the owner to check your staff profile.</p> : null}
      </div>
    </div>
  );

  if (!isManager) {
    return (
      <div>
        <div className="page-head">
          <div>
            <span className="eyebrow">My attendance</span>
            <h1>My shifts &amp; leave</h1>
            <p>Check in at the start of your shift, check out when you finish, and send leave requests for review.</p>
          </div>
        </div>

        {selfShiftCard}

        <div className="grid-main-side">
          <div className="form-stack">
            <div className="panel">
              <div className="panel-head">
                <div>
                  <h2>My recent attendance</h2>
                  <p>Last 30 days of your recorded shifts.</p>
                </div>
              </div>
              {ownAttendance.length ? (
                <div className="table-wrap">
                  <table className="cb-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Check in</th>
                        <th>Check out</th>
                        <th>Hours</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ownAttendance.slice(0, 20).map((a) => (
                        <tr key={a.id}>
                          <td className="strong nowrap">{formatDate(a.work_date)}</td>
                          <td>{formatTime(a.check_in)}</td>
                          <td>{formatTime(a.check_out)}</td>
                          <td>{hoursBetween(a.check_in, a.check_out) ?? '—'}</td>
                          <td>
                            <span className={`pill ${a.status === 'present' ? 'pill-green' : a.status === 'absent' ? 'pill-red' : 'pill-warning'}`}>{a.status.replace('_', ' ')}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title="No attendance yet" description="Your check-ins and check-outs will appear here." figure="lockers" />
              )}
            </div>

            <div className="panel">
              <div className="panel-head">
                <div>
                  <h2>My leave requests</h2>
                  <p>Requests stay pending until a manager or the owner reviews them.</p>
                </div>
              </div>
              {data.leaves.length ? (
                <div className="list-rows">
                  {data.leaves.map((l) => (
                    <div className="list-row" key={l.id}>
                      <div>
                        <strong>
                          {formatDate(l.start_date)} → {formatDate(l.end_date)}
                        </strong>
                        <small>{l.reason}</small>
                      </div>
                      <span className={`pill ${l.status === 'approved' ? 'pill-green' : l.status === 'rejected' ? 'pill-red' : 'pill-warning'}`}>{l.status}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState title="No leave requests" description="Send a request with the form and it will appear here." figure="drawer" />
              )}
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <div>
                <h2>Request leave</h2>
                <p>Your manager or the owner will approve or reject it.</p>
              </div>
            </div>
            <div className="panel-body">
              <div className="form-grid">
                <DateInput label="Start date" value={leaveStart as ComponentProps<typeof DateInput>['value']} onChange={setLeaveStart} isRequired width="100%" />
                <DateInput label="End date" value={leaveEnd as ComponentProps<typeof DateInput>['value']} onChange={setLeaveEnd} isRequired width="100%" />
              </div>
              <div style={{marginTop: 10}}>
                <TextArea label="Reason" value={leaveReason} onChange={(v) => setLeaveReason(v.slice(0, 500))} rows={3} placeholder="Family function, medical leave…" isRequired width="100%" />
              </div>
              <div style={{marginTop: 12}}>
                <Button label={busy ? 'Sending…' : 'Send leave request'} variant="primary" icon={<Send size={15} />} isDisabled={busy} onClick={submitLeave} />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="eyebrow">Team timekeeping</span>
          <h1>Attendance</h1>
          <p>Review daily check-ins, shift history and leave requests. Employees record their own check-in and check-out from their dashboards.</p>
        </div>
        <div className="page-actions">
          <div className="cb-segmented" role="tablist" aria-label="Attendance sections">
            <button type="button" role="tab" aria-selected={tab === 'today'} className={tab === 'today' ? 'is-active' : ''} onClick={() => setTab('today')}>
              Today
            </button>
            <button type="button" role="tab" aria-selected={tab === 'history'} className={tab === 'history' ? 'is-active' : ''} onClick={() => setTab('history')}>
              History
            </button>
            <button type="button" role="tab" aria-selected={tab === 'leaves'} className={tab === 'leaves' ? 'is-active' : ''} onClick={() => setTab('leaves')}>
              Leave requests ({stats.pendingLeaves})
            </button>
          </div>
        </div>
      </div>

      <div className="metric-grid">
        <MetricCard label="Present today" value={stats.present} sub={`of ${stats.activeEmployees} active employees`} tone="orange" icon={<CalendarCheck size={13} />} />
        <MetricCard label="Currently working" value={stats.working} sub="Checked in, not yet out" icon={<Clock size={13} />} />
        <MetricCard label="Pending leave requests" value={stats.pendingLeaves} sub="Waiting for review" tone={stats.pendingLeaves ? 'dark' : 'light'} />
        <MetricCard label="Active employees" value={stats.activeEmployees} sub={`${data.employees.length} total employee records`} icon={<Users size={13} />} />
      </div>

      {selfShiftCard ? <div className="section-gap">{selfShiftCard}</div> : null}

      {tab === 'today' ? (
        <div className="panel section-gap">
          <div className="panel-head">
            <div>
              <h2>Today&apos;s attendance · {formatDate(today)}</h2>
              <p>Employees who have not checked in have no row for today.</p>
            </div>
            <span className="pill pill-neutral">{data.attendance.filter((a) => a.work_date === today).length} check-ins</span>
          </div>
          {data.attendance.filter((a) => a.work_date === today).length ? (
            <div className="table-wrap">
              <table className="cb-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Check in</th>
                    <th>Check out</th>
                    <th>Hours</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.attendance
                    .filter((a) => a.work_date === today)
                    .map((a) => (
                      <tr key={a.id}>
                        <td>
                          <span className="strong">{employeeName(a)}</span>
                          <span className="sub">{a.employees?.employee_code ?? ''}</span>
                        </td>
                        <td>{formatTime(a.check_in)}</td>
                        <td>{formatTime(a.check_out)}</td>
                        <td>{hoursBetween(a.check_in, a.check_out) ?? '—'}</td>
                        <td>
                          <span className={`pill ${a.check_out ? 'pill-blue' : a.status === 'present' ? 'pill-green' : 'pill-warning'}`}>
                            {a.check_out ? 'Checked out' : a.status === 'present' ? 'Working' : a.status.replace('_', ' ')}
                          </span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No one has checked in today" description="Employee check-ins from the waiter, cashier, manager and owner dashboards appear here in real time." figure="lockers" />
          )}
        </div>
      ) : null}

      {tab === 'history' ? (
        <div className="panel section-gap">
          <div className="panel-head">
            <div>
              <h2>Attendance history</h2>
              <p>Last 30 days, newest first.</p>
            </div>
            <div style={{minWidth: 210}}>
              <Selector
                label="Filter by employee"
                isLabelHidden
                value={employeeFilter}
                onChange={setEmployeeFilter}
                width="100%"
                options={[
                  {value: 'all', label: 'All employees'},
                  ...data.employees.map((e) => ({value: e.id, label: `${e.profiles?.full_name ?? e.employee_code} (${e.employee_code})`})),
                ]}
              />
            </div>
          </div>
          {history.length ? (
            <div className="table-wrap">
              <table className="cb-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Employee</th>
                    <th>Check in</th>
                    <th>Check out</th>
                    <th>Hours</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {history.slice(0, 150).map((a) => (
                    <tr key={a.id}>
                      <td className="strong nowrap">{formatDate(a.work_date)}</td>
                      <td>
                        {employeeName(a)}
                        <span className="sub">{a.employees?.employee_code ?? ''}</span>
                      </td>
                      <td>{formatTime(a.check_in)}</td>
                      <td>{formatTime(a.check_out)}</td>
                      <td>{hoursBetween(a.check_in, a.check_out) ?? '—'}</td>
                      <td>
                        <span className={`pill ${a.status === 'present' ? 'pill-green' : a.status === 'absent' ? 'pill-red' : a.status === 'leave' ? 'pill-blue' : 'pill-warning'}`}>
                          {a.status.replace('_', ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No attendance records" description="Check-ins from staff will show up here." figure="lockers" />
          )}
        </div>
      ) : null}

      {tab === 'leaves' ? (
        <div className="panel section-gap">
          <div className="panel-head">
            <div>
              <h2>Leave requests</h2>
              <p>Approve or reject requests. Decisions are recorded with your account and timestamp.</p>
            </div>
            <span className="pill pill-neutral">{data.leaves.length} total</span>
          </div>
          {data.leaves.length ? (
            <div className="table-wrap">
              <table className="cb-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Dates</th>
                    <th>Reason</th>
                    <th>Requested</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data.leaves.map((l) => (
                    <tr key={l.id}>
                      <td>
                        <span className="strong">{l.employees?.profiles?.full_name ?? 'Staff member'}</span>
                        <span className="sub">{l.employees?.employee_code ?? ''}</span>
                      </td>
                      <td className="nowrap">
                        {formatDate(l.start_date)} → {formatDate(l.end_date)}
                      </td>
                      <td style={{maxWidth: 320}}>{l.reason}</td>
                      <td className="nowrap">{formatDate(l.created_at)}</td>
                      <td>
                        <span className={`pill ${l.status === 'approved' ? 'pill-green' : l.status === 'rejected' ? 'pill-red' : 'pill-warning'}`}>{l.status}</span>
                      </td>
                      <td>
                        {l.status === 'pending' ? (
                          <div className="actions">
                            <Button label="Approve" variant="primary" size="sm" isDisabled={busy} onClick={() => act(() => reviewLeaveAction(l.id, 'approved'), 'Leave approved.')} />
                            <Button label="Reject" variant="ghost" size="sm" isDisabled={busy} onClick={() => act(() => reviewLeaveAction(l.id, 'rejected'), 'Leave rejected.')} />
                          </div>
                        ) : (
                          <span style={{fontSize: 12, color: 'var(--cb-muted)'}}>Reviewed</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No leave requests" description="Leave requests from employees will wait here for approval." figure="drawer" />
          )}
        </div>
      ) : null}

      {profile.role === 'manager' ? (
        <p className="form-note" style={{marginTop: 16}}>
          Signed in as {ROLE_LABEL[profile.role]}. Leave decisions and attendance for the whole team are limited to the owner and manager roles by database policy.
        </p>
      ) : null}
    </div>
  );
}
