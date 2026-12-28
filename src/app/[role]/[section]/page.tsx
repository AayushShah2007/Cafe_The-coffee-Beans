import type {Metadata} from 'next';
import {notFound, redirect} from 'next/navigation';
import type {AppRole} from '@/lib/types';
import {ROLES, ROLE_HOME, ROLE_LABEL, ROLE_NAV} from '@/lib/constants';
import {requireStaff} from '@/lib/auth';
import {loadWorkspaceData} from '@/lib/staff-data';
import {StaffShell} from '@/components/staff/StaffShell';
import {DashboardView} from '@/components/staff/DashboardView';
import {OrdersView} from '@/components/staff/OrdersView';
import {PosView} from '@/components/staff/PosView';
import {KitchenView} from '@/components/staff/KitchenView';
import {WaiterView} from '@/components/staff/WaiterView';
import {TablesView} from '@/components/staff/TablesView';
import {MenuView} from '@/components/staff/MenuView';
import {InventoryView} from '@/components/staff/InventoryView';
import {ExpensesView} from '@/components/staff/ExpensesView';
import {StaffView} from '@/components/staff/StaffView';
import {AttendanceView} from '@/components/staff/AttendanceView';
import {ReservationsView} from '@/components/staff/ReservationsView';
import {MessagesView} from '@/components/staff/MessagesView';
import {ReportsView} from '@/components/staff/ReportsView';
import {GalleryView} from '@/components/staff/GalleryView';
import {WebsiteView} from '@/components/staff/WebsiteView';
import {SettingsView} from '@/components/staff/SettingsView';
import {AuditView} from '@/components/staff/AuditView';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{role: string; section: string}>;
}

export async function generateMetadata({params}: PageProps): Promise<Metadata> {
  const {role, section} = await params;
  if (!ROLES.includes(role as AppRole)) return {title: 'Staff'};
  const navItem = ROLE_NAV[role as AppRole].find((item) => item.section === section);
  return {
    title: navItem ? `${navItem.label} · ${ROLE_LABEL[role as AppRole]}` : 'Staff workspace',
    robots: {index: false, follow: false},
  };
}

export default async function StaffSectionPage({params}: PageProps) {
  const {role: roleParam, section} = await params;
  if (!ROLES.includes(roleParam as AppRole)) notFound();
  const role = roleParam as AppRole;

  const session = await requireStaff();
  if (session.profile.role !== role) {
    // Direct URL access to another role's workspace is redirected to the user's own home.
    redirect(ROLE_HOME[session.profile.role] ?? '/staff/login');
  }

  const allowed = ROLE_NAV[role].some((item) => item.section === section);
  if (!allowed) notFound();

  const data = await loadWorkspaceData(session, section);

  // Kitchen staff use the dedicated dark, tablet-first display shell.
  if (role === 'kitchen') {
    return <KitchenView profile={session.profile} orders={data.orders} />;
  }

  // Waiters use the mobile-first service shell for both of their sections.
  if (role === 'waiter') {
    return <WaiterView profile={session.profile} section={section} data={data} />;
  }

  let content: React.ReactNode = null;
  switch (section) {
    case 'dashboard':
      content = <DashboardView profile={session.profile} data={data} />;
      break;
    case 'orders':
      content = <OrdersView profile={session.profile} data={data} />;
      break;
    case 'pos':
      content = <PosView profile={session.profile} data={data} />;
      break;
    case 'kitchen':
      content = <KitchenView profile={session.profile} orders={data.orders} embedded />;
      break;
    case 'tables':
      content = <TablesView data={data} />;
      break;
    case 'menu':
      content = <MenuView data={data} />;
      break;
    case 'inventory':
      content = <InventoryView profile={session.profile} data={data} />;
      break;
    case 'expenses':
      content = <ExpensesView profile={session.profile} data={data} />;
      break;
    case 'staff':
      content = <StaffView profile={session.profile} data={data} />;
      break;
    case 'attendance':
      content = <AttendanceView profile={session.profile} data={data} />;
      break;
    case 'reservations':
      content = <ReservationsView profile={session.profile} data={data} />;
      break;
    case 'messages':
      content = <MessagesView profile={session.profile} data={data} />;
      break;
    case 'reports':
      content = <ReportsView profile={session.profile} data={data} />;
      break;
    case 'gallery':
      content = <GalleryView profile={session.profile} data={data} />;
      break;
    case 'website':
      content = <WebsiteView data={data} />;
      break;
    case 'settings':
      content = <SettingsView data={data} />;
      break;
    case 'audit':
      content = <AuditView data={data} />;
      break;
    default:
      notFound();
  }

  return (
    <StaffShell profile={session.profile} section={section}>
      {content}
    </StaffShell>
  );
}
