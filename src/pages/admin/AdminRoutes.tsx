import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '../../theme/broadside.css';
import './admin.css';
import { lazy, type ReactNode } from 'react';
import { Theme } from '@astryxdesign/core/theme';
import { broadsideTheme } from '../../theme/broadside.js';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from '../../hooks/useAuth';

const LoginPage = lazy(() => import('./LoginPage'));
const AdminLayout = lazy(() => import('./AdminLayout'));
const TodayPage = lazy(() => import('./TodayPage'));
const OrdersPage = lazy(() => import('./OrdersPage'));
const ReportsPage = lazy(() => import('./ReportsPage'));
const MenuPage = lazy(() => import('./MenuPage'));
const SettingsPage = lazy(() => import('./SettingsPage'));

function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, isAdmin, loading } = useAuth();
  if (loading) return <p role="status">Checking access…</p>;
  if (!user) return <Navigate to="/admin/login" replace />;
  if (!isAdmin) return <Navigate to="/admin/login" replace state={{ denied: true }} />;
  return <>{children}</>;
}

/** Everything under /admin. Loaded lazily, so Firebase Auth stays off the storefront. */
export default function AdminRoutes() {
  return (
    <Theme theme={broadsideTheme} mode="light">
    <AuthProvider>
      <Routes>
        <Route path="login" element={<LoginPage />} />
        <Route
          element={
            <RequireAdmin>
              <AdminLayout />
            </RequireAdmin>
          }
        >
          <Route index element={<TodayPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="menu" element={<MenuPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </AuthProvider>
    </Theme>
  );
}
