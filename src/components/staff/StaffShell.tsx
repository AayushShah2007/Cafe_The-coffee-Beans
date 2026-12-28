'use client';

import Link from 'next/link';
import Image from 'next/image';
import {usePathname} from 'next/navigation';
import {
  Armchair,
  Boxes,
  CalendarCheck,
  CalendarClock,
  ChartNoAxesCombined,
  ChefHat,
  Coffee,
  ConciergeBell,
  Globe2,
  Images,
  LayoutDashboard,
  LogOut,
  Mail,
  ReceiptText,
  ScanLine,
  ScrollText,
  Settings,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {ROLE_LABEL, ROLE_NAV} from '@/lib/constants';
import {initials, formatDate} from '@/lib/utils';
import type {Profile} from '@/lib/types';
import {logoutAction} from '@/app/actions/auth';

const ICONS: Record<string, LucideIcon> = {
  LayoutDashboard,
  ReceiptText,
  ScanLine,
  ChefHat,
  Armchair,
  Coffee,
  Boxes,
  Wallet,
  Users,
  CalendarCheck,
  CalendarClock,
  Mail,
  ChartNoAxesCombined,
  Images,
  Globe2,
  Settings,
  ScrollText,
  ConciergeBell,
};

export function StaffShell({
  profile,
  section,
  children,
}: {
  profile: Profile;
  section: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const nav = ROLE_NAV[profile.role] ?? [];
  const current = nav.find((n) => n.section === section);

  return (
    <div className="staff-shell">
      <aside className="staff-side" aria-label="Staff navigation">
        <Link href={`/${profile.role}/${nav[0]?.section ?? 'dashboard'}`} className="staff-brand">
          <Image src="/logo-mark.svg" alt="" width={34} height={34} priority />
          <span>
            <strong>THE COFFEE BEAN</strong>
            <span>{ROLE_LABEL[profile.role]} console</span>
          </span>
        </Link>

        <nav className="staff-nav" aria-label={`${ROLE_LABEL[profile.role]} sections`}>
          <span className="staff-nav-label">Workspace</span>
          {nav.map((item) => {
            const Icon = ICONS[item.icon] ?? LayoutDashboard;
            const href = `/${profile.role}/${item.section}`;
            const active = section === item.section || pathname === href;
            return (
              <Link key={item.section} href={href} className={`staff-nav-link ${active ? 'is-active' : ''}`} aria-current={active ? 'page' : undefined}>
                <Icon size={16} strokeWidth={1.9} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="staff-side-foot">
          <div className="staff-side-user">
            <span className="staff-avatar">{initials(profile.full_name)}</span>
            <div>
              <strong>{profile.full_name || profile.email}</strong>
              <span>{ROLE_LABEL[profile.role]}</span>
            </div>
          </div>
          <form action={logoutAction}>
            <Button
              label="Sign out"
              type="submit"
              variant="ghost"
              size="sm"
              width="100%"
              icon={<LogOut size={14} />}
              className="cb-btn cb-btn-ghost-light cb-btn-sm"
            />
          </form>
        </div>
      </aside>

      <div className="staff-main">
        <header className="staff-topbar">
          <span className="staff-topbar-title">{current?.label ?? ROLE_LABEL[profile.role]}</span>
          <div className="staff-topbar-meta">
            <span className="live-dot">Live</span>
            <span className="nowrap">{formatDate(new Date())}</span>
            <span className="nowrap">IC Colony · Mumbai</span>
          </div>
        </header>
        <div className="staff-content">{children}</div>
      </div>
    </div>
  );
}
