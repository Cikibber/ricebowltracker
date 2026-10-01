import { Outlet, Link, useLocation } from 'react-router-dom';
import {
  AppShell,
  Group,
  Text,
  Button,
  Container,
  Box,
  Anchor,
  Divider,
} from '@mantine/core';
import { IconBowlFilled, IconSearch, IconLock } from '@tabler/icons-react';

export default function PublicLayout() {
  const location = useLocation();

  return (
    <AppShell
      header={{ height: 72 }}
      padding={0}
      styles={{
        header: {
          background: 'rgba(20, 20, 20, 0.85)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
        },
        main: {
          background: 'transparent',
          minHeight: 'calc(100vh - 72px)',
        },
      }}
    >
      <AppShell.Header>
        <Container size="xl" h="100%">
          <Group h="100%" justify="space-between">
            {/* Logo */}
            <Anchor component={Link} to="/" underline="never">
              <Group gap={10}>
                <Box
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    background: 'linear-gradient(135deg, #FFB300, #FF8F00)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <IconBowlFilled size={22} color="#141414" />
                </Box>
                <div>
                  <Text
                    fw={800}
                    size="lg"
                    style={{
                      lineHeight: 1.1,
                      background: 'linear-gradient(135deg, #FFE082, #FFB300)',
                      WebkitBackgroundClip: 'text',
                      WebkitTextFillColor: 'transparent',
                      backgroundClip: 'text',
                    }}
                  >
                    RiceBowl
                  </Text>
                  <Text size="xs" c="dimmed" fw={500} style={{ letterSpacing: '0.12em', lineHeight: 1 }}>
                    DAILY KITCHEN
                  </Text>
                </div>
              </Group>
            </Anchor>

            {/* Navigation */}
            <Group gap="xs">
              <Button
                component={Link}
                to="/"
                variant={location.pathname === '/' ? 'light' : 'subtle'}
                color="amber"
                size="sm"
                leftSection={<IconBowlFilled size={16} />}
              >
                Menu
              </Button>
              <Button
                component={Link}
                to="/status"
                variant={location.pathname === '/status' ? 'light' : 'subtle'}
                color="amber"
                size="sm"
                leftSection={<IconSearch size={16} />}
              >
                Payment Status
              </Button>
              <Divider orientation="vertical" color="dark.4" mx={4} />
              <Button
                component={Link}
                to="/admin/login"
                variant="subtle"
                color="gray"
                size="sm"
                leftSection={<IconLock size={16} />}
              >
                Admin
              </Button>
            </Group>
          </Group>
        </Container>
      </AppShell.Header>

      <AppShell.Main>
        <Outlet />

        {/* Footer */}
        <Box
          component="footer"
          py={40}
          mt={80}
          style={{
            borderTop: '1px solid rgba(255, 255, 255, 0.06)',
            background: 'rgba(20, 20, 20, 0.5)',
          }}
        >
          <Container size="xl">
            <Group justify="space-between" align="flex-start">
              <div>
                <Group gap={8} mb={8}>
                  <Box
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 8,
                      background: 'linear-gradient(135deg, #FFB300, #FF8F00)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <IconBowlFilled size={16} color="#141414" />
                  </Box>
                  <Text fw={700} size="md" className="gradient-text">
                    RiceBowl Daily Kitchen
                  </Text>
                </Group>
                <Text size="sm" c="dimmed" maw={300}>
                  Freshly crafted rice bowls made with love every day. Quality ingredients, bold flavors.
                </Text>
              </div>
              <div style={{ textAlign: 'right' }}>
                <Text size="xs" c="dimmed" mb={4}>
                  © {new Date().getFullYear()} RiceBowl Daily Kitchen
                </Text>
                <Text size="xs" c="dimmed">
                  Crafted with 🍚 and passion
                </Text>
              </div>
            </Group>
          </Container>
        </Box>
      </AppShell.Main>
    </AppShell>
  );
}
