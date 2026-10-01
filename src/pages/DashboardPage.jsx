import { useState } from 'react';
import { Title, Text, Grid, Group, Paper, Box, Badge, Stack, Button } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { BarChart } from '@mantine/charts';
import {
  IconReceipt,
  IconCash,
  IconCalendarWeek,
  IconTrendingUp,
  IconAlertCircle,
  IconRefresh,
  IconCheck,
} from '@tabler/icons-react';
import { useOrders } from '../hooks/useOrders';
import { useMenu } from '../hooks/useMenu';
import StatCard from '../components/StatCard';
import PaymentBadge from '../components/PaymentBadge';
import { formatCurrency, getWeeklyChartData } from '../data/utils';
import dayjs from 'dayjs';

// Updated menu data for syncing — 2 active menus only
const MENU_SYNC_DATA = [
  {
    id: 'ricebowl',
    description: 'Nasi hangat pulen dengan lauk ayam suwir berbumbu rempah pilihan, telur dadar lembut, acar timun-wortel segar, dan sambal ulek khas buatan sendiri. Porsi pas untuk makan siang yang mengenyangkan dan penuh cita rasa nusantara.',
    imagePath: '/ricebowl.png',
  },
  {
    id: 'lunch-catering',
    description: 'Paket makan siang bergizi premium — nasi putih, protein pilihan (ayam bakar/ikan), sayur segar, buah potong, dan sambal matah. Ideal untuk katering harian kantor, arisan, dan event besar. Disajikan dalam kemasan eksklusif.',
    imagePath: '/lunch-catering.png',
  },
];

export default function DashboardPage() {
  const { orders, stats, error } = useOrders();
  const { updateMenuItem } = useMenu();
  const [syncing, setSyncing] = useState(false);

  const handleSyncMenu = async () => {
    setSyncing(true);
    try {
      for (const { id, ...data } of MENU_SYNC_DATA) {
        await updateMenuItem(id, data);
      }
      notifications.show({
        title: 'Menu Synced!',
        message: 'All 2 menu descriptions and images have been updated.',
        color: 'teal',
        icon: <IconCheck size={18} />,
      });
    } catch (err) {
      notifications.show({
        title: 'Sync Failed',
        message: err.message || 'Failed to update menu data.',
        color: 'red',
        icon: <IconAlertCircle size={18} />,
      });
    } finally {
      setSyncing(false);
    }
  };

  const chartData = getWeeklyChartData(orders);
  const recentOrders = orders.slice(0, 5);

  return (
    <div>
      {/* Page Header */}
      <Group justify="space-between" align="flex-end" mb="xl">
        <div>
          <Text size="xs" tt="uppercase" fw={700} c="dimmed" style={{ letterSpacing: '0.1em' }}>
            Overview
          </Text>
          <Title order={2} fw={800} mt={4}>
            <Text
              span
              style={{
                background: 'linear-gradient(135deg, #FFFDF7, #FFE082)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              Dashboard
            </Text>
          </Title>
        </div>
        <Group gap="sm">
          <Button
            variant="light"
            color="teal"
            size="xs"
            leftSection={<IconRefresh size={14} />}
            loading={syncing}
            onClick={handleSyncMenu}
          >
            Sync Menu Data
          </Button>
          <Badge variant="light" color="amber" size="lg">
            {dayjs().format('dddd, DD MMMM YYYY')}
          </Badge>
        </Group>
      </Group>

      {/* ─── Firestore error banner ─── */}
      {error && (
        <Paper px="md" py="sm" radius="md" mb="md" style={{ background: 'rgba(255,107,107,0.08)', border: '1px solid rgba(255,107,107,0.3)' }}>
          <Group gap="xs">
            <IconAlertCircle size={16} color="#FF6B6B" />
            <Text size="sm" fw={600} c="#FF8A80">
              {error?.code === 'permission-denied'
                ? 'Firestore denied access — check rules and admin sign-in.'
                : error?.code === 'failed-precondition'
                  ? 'Missing Firestore composite index — deploy firestore.indexes.json.'
                  : `Failed to load orders (${error?.code || 'unknown error'}).`}
            </Text>
          </Group>
        </Paper>
      )}

      {/* Data-scope note: stats reflect the loaded live window */}
      <Group mb="md">
        <Badge variant="outline" color="gray" size="sm">
          Stats scope: {stats.windowLabel}
        </Badge>
        <Text size="xs" c="dimmed">
          Unpaid badge counts loaded orders only — use Orders → All-Time for full accounting.
        </Text>
      </Group>

      {/* Stat Cards */}
      <Grid mb="xl">
        <Grid.Col span={{ base: 12, xs: 6, md: 3 }}>
          <StatCard
            icon={IconReceipt}
            label="Today's Orders"
            value={stats.todayOrderCount}
            subValue={`${stats.unpaidCount} unpaid`}
            color="amber"
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12, xs: 6, md: 3 }}>
          <StatCard
            icon={IconCash}
            label="Today's Revenue"
            value={formatCurrency(stats.todayRevenue)}
            color="teal"
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12, xs: 6, md: 3 }}>
          <StatCard
            icon={IconCalendarWeek}
            label="This Week's Orders"
            value={stats.weekOrderCount}
            color="blue"
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12, xs: 6, md: 3 }}>
          <StatCard
            icon={IconTrendingUp}
            label="Weekly Revenue"
            value={formatCurrency(stats.weekRevenue)}
            color="grape"
          />
        </Grid.Col>
      </Grid>

      {/* Charts & Recent Orders */}
      <Grid>
        {/* Revenue Chart */}
        <Grid.Col span={{ base: 12, md: 7 }}>
          <Paper
            p="xl"
            radius="lg"
            style={{
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.06)',
            }}
          >
            <Group justify="space-between" mb="lg">
              <div>
                <Text size="xs" tt="uppercase" fw={700} c="dimmed" style={{ letterSpacing: '0.08em' }}>
                  Revenue
                </Text>
                <Text size="lg" fw={700} mt={4}>
                  Weekly Overview
                </Text>
              </div>
              <Badge variant="light" color="amber" size="sm">
                Last 7 Days
              </Badge>
            </Group>
            <BarChart
              h={280}
              data={chartData}
              dataKey="day"
              series={[
                { name: 'revenue', label: 'Revenue', color: 'amber.5' },
              ]}
              tickLine="none"
              gridAxis="y"
              valueFormatter={(value) => formatCurrency(value)}
              barProps={{ radius: [6, 6, 0, 0] }}
              styles={{
                axis: { color: '#525252' },
                grid: { stroke: 'rgba(255,255,255,0.04)' },
              }}
            />
          </Paper>
        </Grid.Col>

        {/* Recent Orders */}
        <Grid.Col span={{ base: 12, md: 5 }}>
          <Paper
            p="xl"
            radius="lg"
            style={{
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.06)',
            }}
          >
            <Group justify="space-between" mb="lg">
              <div>
                <Text size="xs" tt="uppercase" fw={700} c="dimmed" style={{ letterSpacing: '0.08em' }}>
                  Activity
                </Text>
                <Text size="lg" fw={700} mt={4}>
                  Recent Orders
                </Text>
              </div>
              {stats.unpaidCount > 0 && (
                <Badge
                  variant="light"
                  color="red"
                  size="sm"
                  leftSection={<IconAlertCircle size={12} />}
                >
                  {stats.unpaidCount} Unpaid
                </Badge>
              )}
            </Group>

            <Stack gap={0}>
              {recentOrders.map((order, i) => (
                <Box
                  key={order.id}
                  py="sm"
                  px="xs"
                  style={{
                    borderBottom:
                      i < recentOrders.length - 1
                        ? '1px solid rgba(255, 255, 255, 0.04)'
                        : 'none',
                    borderRadius: 8,
                    transition: 'background 0.15s',
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.02)';
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  <Group justify="space-between" wrap="nowrap">
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <Group gap="xs" wrap="nowrap">
                        <Text size="sm" fw={600} truncate="end">
                          {order.customerName}
                        </Text>
                        <Text size="xs" c="dimmed">
                          {order.orderId}
                        </Text>
                      </Group>
                      <Group gap="xs" mt={2}>
                        <Text size="xs" c="dimmed">
                          {order.items.length} item{order.items.length > 1 ? 's' : ''} •{' '}
                          {dayjs(order.createdAt).format('HH:mm')}
                        </Text>
                      </Group>
                    </div>
                    <Stack gap={4} align="flex-end">
                      <Text size="sm" fw={700} className="gradient-text">
                        {formatCurrency(order.totalAmount)}
                      </Text>
                      <PaymentBadge status={order.paymentStatus} size="xs" />
                    </Stack>
                  </Group>
                </Box>
              ))}
            </Stack>
          </Paper>
        </Grid.Col>
      </Grid>
    </div>
  );
}
