'use client';

import {useEffect, useRef} from 'react';
import {useRouter} from 'next/navigation';
import {
  Basket,
  Branches,
  Drawer,
  Lockers,
  Phosphor,
  Plot,
  Query,
  Relay,
  Stack,
  Turntable,
} from '@lucasmarkes/hairline/react';
import {createClient} from '@/lib/supabase/client';
import {
  ORDER_STATUS_LABEL,
  ORDER_TYPE_LABEL,
  PAYMENT_LABEL,
  RESERVATION_STATUS_LABEL,
  ROLE_LABEL,
} from '@/lib/constants';
import type {AppRole, OrderStatus, PaymentStatus, ReservationStatus, TableStatus} from '@/lib/types';

export type FigureName = 'basket' | 'query' | 'drawer' | 'plot' | 'relay' | 'stack' | 'lockers' | 'branches' | 'turntable' | 'phosphor';

type FigureComponent = typeof Basket;

const FIGURES: Record<FigureName, FigureComponent> = {
  basket: Basket,
  query: Query,
  drawer: Drawer,
  plot: Plot,
  relay: Relay,
  stack: Stack,
  lockers: Lockers,
  branches: Branches,
  turntable: Turntable,
  phosphor: Phosphor,
};

export function EmptyState({
  title,
  description,
  figure = 'basket',
  dark = false,
  action,
}: {
  title: string;
  description?: string;
  figure?: FigureName;
  dark?: boolean;
  action?: React.ReactNode;
}) {
  const Figure = FIGURES[figure];
  return (
    <div className={`empty-state-cb ${dark ? 'is-dark' : ''}`} style={dark ? {color: '#a49d92'} : undefined}>
      <div className={`hairline-empty ${dark ? 'is-dark' : ''}`}>
        <Figure
          intensity={0.45}
          theme={dark ? 'dark' : 'light'}
          label={`${title} — decorative line illustration`}
        />
      </div>
      <strong style={dark ? {color: '#f4efe6'} : undefined}>{title}</strong>
      {description ? <p style={{margin: '4px 0 0'}}>{description}</p> : null}
      {action ? <div style={{marginTop: 14}}>{action}</div> : null}
    </div>
  );
}

export function OrderStatusPill({status}: {status: OrderStatus}) {
  const tone: Record<OrderStatus, string> = {
    new: 'orange',
    accepted: 'warning',
    preparing: 'blue',
    ready: 'green',
    completed: 'neutral',
    cancelled: 'red',
  };
  return <span className={`pill pill-${tone[status]}`}>{ORDER_STATUS_LABEL[status]}</span>;
}

export function PaymentStatusPill({status}: {status: PaymentStatus}) {
  const label = status === 'paid' ? 'Paid' : status === 'refunded' ? 'Refunded' : 'Unpaid';
  return <span className={`pill pill-${status === 'paid' ? 'green' : status === 'refunded' ? 'blue' : 'orange'}`}>{label}</span>;
}

export function ReservationStatusPill({status}: {status: ReservationStatus}) {
  const tone: Record<ReservationStatus, string> = {
    pending: 'warning',
    approved: 'green',
    rejected: 'red',
    cancelled: 'neutral',
  };
  return <span className={`pill pill-${tone[status]}`}>{RESERVATION_STATUS_LABEL[status]}</span>;
}

export function TableStatusPill({status}: {status: TableStatus}) {
  const tone: Record<TableStatus, string> = {
    available: 'green',
    occupied: 'orange',
    reserved: 'blue',
    inactive: 'neutral',
  };
  return <span className={`pill pill-${tone[status]}`}>{status}</span>;
}

export function TypePill({type}: {type: string}) {
  return <span className="pill pill-neutral">{ORDER_TYPE_LABEL[type] ?? type}</span>;
}

export function MethodPill({method}: {method: string}) {
  return <span className="pill pill-neutral">{PAYMENT_LABEL[method] ?? method}</span>;
}

export function RolePill({role}: {role: AppRole}) {
  return <span className={`pill ${role === 'owner' ? 'pill-dark' : role === 'manager' ? 'pill-orange' : 'pill-neutral'}`}>{ROLE_LABEL[role]}</span>;
}

export function MetricCard({
  label,
  value,
  sub,
  tone = 'light',
  icon,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  tone?: 'light' | 'dark' | 'orange';
  icon?: React.ReactNode;
}) {
  const cls = tone === 'dark' ? 'is-dark' : tone === 'orange' ? 'is-orange' : '';
  return (
    <div className={`metric-card ${cls}`}>
      <div className="metric-label">
        {icon}
        {label}
      </div>
      <div className="metric-value">{value}</div>
      {sub ? <div className="metric-sub">{sub}</div> : null}
    </div>
  );
}

/**
 * Subscribes to Supabase Realtime for one or more tables and refreshes the
 * server-rendered workspace. RLS applies to Realtime just like normal reads.
 */
export function useRealtimeRefresh(
  tables: string[],
  onChange?: (payload: {table: string; eventType: string; new: Record<string, unknown>; old: Record<string, unknown>}) => void,
) {
  const router = useRouter();
  const callbackRef = useRef(onChange);
  const tableKey = tables.join('|');

  useEffect(() => {
    callbackRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    const tableList = tableKey.split('|');
    let timer: ReturnType<typeof setTimeout> | null = null;
    const channelName = `cafe-rt-${tableList.join('-')}-${Math.random().toString(36).slice(2, 9)}`;
    const channel = supabase.channel(channelName);

    for (const table of tableList) {
      channel.on(
        'postgres_changes' as never,
        {event: '*', schema: 'public', table},
        (payload: {eventType?: string; new?: Record<string, unknown>; old?: Record<string, unknown>}) => {
          callbackRef.current?.({
            table,
            eventType: payload.eventType ?? 'UPDATE',
            new: payload.new ?? {},
            old: payload.old ?? {},
          });
          if (timer) clearTimeout(timer);
          timer = setTimeout(() => router.refresh(), 300);
        },
      );
    }

    channel.subscribe();

    return () => {
      if (timer) clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [tableKey, router]);
}

export function downloadJSON(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
