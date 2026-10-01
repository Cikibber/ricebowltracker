import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AppShell,
  Group,
  Text,
  Button,
  Box,
  NavLink,
  Stack,
  Divider,
  Avatar,
} from '@mantine/core';
import {
  IconBowlFilled,
  IconDashboard,
  IconReceipt,
  IconLogout,
  IconArrowLeft,
  IconUser,
} from '@tabler/icons-react';
import { useAuth } from '../../hooks/useAuth';

export default function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/admin/login');
    } catch (err) {
      console.error('Logout failed:', err);
    }
  };

  const navItems = [
    {
      label: 'Dashboard',
      icon: IconDashboard,
      to: '/admin',
      active: location.pathname === '/admin',
    },
    {
      label: 'Order Management',
      icon: IconReceipt,
      to: '/admin/orders',
      active: location.pathname === '/admin/orders',
    },
  ];

  return (
    <AppShell
      navbar={{
        width: 280,
        breakpoint: 'sm',
      }}
      padding="md"
      styles={{
        navbar: {
          background: 'rgba(20, 20, 20, 0.95)',
          borderRight: '1px solid rgba(255, 255, 255, 0.06)',
        },
        main: {
          background: 'var(--rb-charcoal-deep)',
        },
      }}
    >
      <AppShell.Navbar p="md">
        <Stack justify="space-between" h="100%">
          <div>
            {/* Logo */}
            <Group gap={10} mb="xl" pl={4}>
              <Box
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: 'linear-gradient(135deg, #FFB300, #FF8F00)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <IconBowlFilled size={20} color="#141414" />
              </Box>
              <div>
                <Text fw={800} size="md" className="gradient-text" style={{ lineHeight: 1.1 }}>
                  RiceBowl
                </Text>
                <Text size="10px" c="dimmed" fw={600} style={{ letterSpacing: '0.15em' }}>
                  ADMIN PANEL
                </Text>
              </div>
            </Group>

            <Divider color="dark.4" mb="md" />

            {/* Nav Items */}
            <Stack gap={4}>
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  component={Link}
                  to={item.to}
                  label={item.label}
                  leftSection={<item.icon size={20} stroke={1.5} />}
                  active={item.active}
                  variant="light"
                  color="amber"
                  style={{
                    borderRadius: 10,
                    fontWeight: item.active ? 600 : 500,
                  }}
                />
              ))}
            </Stack>

            <Divider color="dark.4" my="md" />

            <NavLink
              component={Link}
              to="/"
              label="Back to Storefront"
              leftSection={<IconArrowLeft size={18} stroke={1.5} />}
              variant="subtle"
              color="gray"
              style={{ borderRadius: 10 }}
            />
          </div>

          {/* User Info & Logout */}
          <div>
            <Divider color="dark.4" mb="md" />
            <Group justify="space-between" align="center" pl={4}>
              <Group gap="sm">
                <Avatar
                  size={36}
                  radius="xl"
                  color="amber"
                  variant="light"
                >
                  <IconUser size={18} />
                </Avatar>
                <div>
                  <Text size="sm" fw={600} lineClamp={1}>
                    {user?.email || 'Admin'}
                  </Text>
                  <Text size="xs" c="dimmed">
                    Owner
                  </Text>
                </div>
              </Group>
              <Button
                variant="subtle"
                color="gray"
                size="xs"
                onClick={handleLogout}
                leftSection={<IconLogout size={14} />}
              >
                Logout
              </Button>
            </Group>
          </div>
        </Stack>
      </AppShell.Navbar>

      <AppShell.Main>
        <Box p="md">
          <Outlet />
        </Box>
      </AppShell.Main>
    </AppShell>
  );
}
