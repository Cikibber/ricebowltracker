import { forwardRef, useSyncExternalStore, type AnchorHTMLAttributes } from 'react';
import { Link as RouterLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AppShell } from '@astryxdesign/core/AppShell';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { LinkProvider } from '@astryxdesign/core/Link';
import { Stack } from '@astryxdesign/core/Stack';
import { TopNav, TopNavHeading, TopNavItem } from '@astryxdesign/core/TopNav';
import { useToast } from '@astryxdesign/core/Toast';
import { useAuth } from '../../hooks/useAuth';
import { OrdersProvider } from '../../hooks/useOrders';
import { NewOrderAlerts } from './today/NewOrderAlerts';

const DESTINATIONS = [
  { to: '/admin', label: 'Today' },
  { to: '/admin/orders', label: 'Orders' },
  { to: '/admin/reports', label: 'Reports' },
  { to: '/admin/menu', label: 'Menu' },
  { to: '/admin/settings', label: 'Settings' },
] as const;

type AnchorProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href?: string; to?: string };

/** Astryx links render through the router, so nav never reloads the page. */
const AppLink = forwardRef<HTMLAnchorElement, AnchorProps>(function AppLink({ href, to, ...rest }, ref) {
  const target = to ?? href ?? '/';
  if (/^[a-z]+:/i.test(target)) return <a ref={ref} href={target} {...rest} />;
  return <RouterLink ref={ref} to={target} {...rest} />;
});

function subscribeToConnection(notify: () => void) {
  window.addEventListener('online', notify);
  window.addEventListener('offline', notify);
  return () => {
    window.removeEventListener('online', notify);
    window.removeEventListener('offline', notify);
  };
}

function OfflineBanner() {
  const isOnline = useSyncExternalStore(subscribeToConnection, () => navigator.onLine);
  if (isOnline) return null;
  return (
    <Banner
      status="warning"
      title="You are offline"
      description="New orders will not appear, and changes are not saved until you reconnect."
      collapsible={false}
    />
  );
}

export default function AdminLayout() {
  const { pathname } = useLocation();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const showToast = useToast();

  async function handleLogout() {
    try {
      await logout();
      navigate('/admin/login', { replace: true });
    } catch {
      showToast({ body: 'Could not sign out. Try again.', type: 'error' });
    }
  }

  const items = DESTINATIONS.map((d) => (
    <TopNavItem
      key={d.to}
      label={d.label}
      href={d.to}
      isSelected={d.to === '/admin' ? pathname === '/admin' || pathname === '/admin/' : pathname.startsWith(d.to)}
    />
  ));

  return (
    <LinkProvider component={AppLink}>
      <AppShell
        height="auto"
        variant="section"
        contentPadding={4}
        topNav={
          <TopNav
            label="Admin"
            heading={<TopNavHeading heading="RiceBowl Kitchen" headingHref="/admin" />}
            startContent={items}
            endContent={<Button label="Log out" variant="ghost" size="sm" clickAction={handleLogout} />}
          />
        }
      >
        <Stack hAlign="center">
          <Stack width="100%" maxWidth="72rem" gap={6}>
            <OfflineBanner />
            <OrdersProvider>
              <NewOrderAlerts>
                <Outlet />
              </NewOrderAlerts>
            </OrdersProvider>
          </Stack>
        </Stack>
      </AppShell>
    </LinkProvider>
  );
}
