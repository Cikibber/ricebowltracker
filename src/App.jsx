import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import riceBowlTheme from './theme';

// Layouts
import PublicLayout from './components/Layout/PublicLayout';
import AdminLayout from './components/Layout/AdminLayout';
import ProtectedRoute from './components/Auth/ProtectedRoute';

// Pages
import StorefrontPage from './pages/StorefrontPage';
import PaymentStatusPage from './pages/PaymentStatusPage';
import AdminLoginPage from './pages/AdminLoginPage';
import DashboardPage from './pages/DashboardPage';
import OrderManagementPage from './pages/OrderManagementPage';

export default function App() {
  return (
    <MantineProvider theme={riceBowlTheme} defaultColorScheme="dark">
      <Notifications position="top-right" zIndex={2077} />
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<StorefrontPage />} />
            <Route path="/status" element={<PaymentStatusPage />} />
          </Route>

          {/* Admin Login (standalone — no layout) */}
          <Route path="/admin/login" element={<AdminLoginPage />} />

          {/* Protected Admin Routes */}
          <Route
            element={
              <ProtectedRoute>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/admin" element={<DashboardPage />} />
            <Route path="/admin/orders" element={<OrderManagementPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </MantineProvider>
  );
}
