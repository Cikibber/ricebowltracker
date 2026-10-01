import { useState } from 'react';
import {
  Container,
  Title,
  Text,
  TextInput,
  Stack,
  Box,
  Paper,
  Group,
  Badge,
  Table,
  Divider,
  ActionIcon,
  Loader,
  Button,
} from '@mantine/core';
import { IconSearch, IconReceipt, IconX, IconFlame, IconArrowRight } from '@tabler/icons-react';
import { usePublicOrderSearch } from '../hooks/usePublicOrderSearch';
import PaymentBadge from '../components/PaymentBadge';
import { formatCurrency } from '../data/utils';
import dayjs from 'dayjs';

export default function PaymentStatusPage() {
  const { results, loading, hasSearched, error, search, clear } = usePublicOrderSearch();
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearch = () => {
    if (searchQuery.trim().length >= 3) {
      search(searchQuery);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  const clearSearch = () => {
    setSearchQuery('');
    clear();
  };

  return (
    <div>
      {/* Hero */}
      <Box
        py={64}
        style={{
          background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)',
          borderBottom: '1px solid rgba(255, 193, 7, 0.1)',
        }}
        className="hero-pattern"
      >
        <Container size="sm">
          <Stack align="center" gap="lg">
            <Box
              className="animate-fade-in"
              style={{
                width: 64,
                height: 64,
                borderRadius: 20,
                background: 'linear-gradient(135deg, #64B5F6, #42A5F5)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 8px 32px rgba(100, 181, 246, 0.3)',
              }}
            >
              <IconReceipt size={30} color="#141414" />
            </Box>

            <Title
              order={1}
              ta="center"
              className="animate-fade-in-up"
              style={{
                fontSize: 'clamp(1.8rem, 4vw, 2.8rem)',
                fontWeight: 800,
              }}
            >
              <Text
                span
                style={{
                  background: 'linear-gradient(135deg, #FFFDF7 0%, #E3F2FD 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text',
                }}
              >
                Payment Status
              </Text>
            </Title>

            <Text
              size="md"
              c="dimmed"
              ta="center"
              maw={420}
              className="animate-fade-in-up stagger-2"
            >
              Masukkan nama Anda atau Order ID untuk mengecek status pembayaran.
            </Text>

            {/* Search Input */}
            <Box
              w="100%"
              maw={480}
              className="animate-fade-in-up stagger-3"
            >
              <Group gap="xs">
                <TextInput
                  size="lg"
                  placeholder="Nama atau Order ID (mis: RB-0912-001)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.currentTarget.value)}
                  onKeyDown={handleKeyDown}
                  leftSection={<IconSearch size={20} />}
                  rightSection={
                    searchQuery ? (
                      <ActionIcon variant="subtle" color="gray" onClick={clearSearch} size="sm">
                        <IconX size={14} />
                      </ActionIcon>
                    ) : null
                  }
                  style={{ flex: 1 }}
                  styles={{
                    input: {
                      background: 'rgba(255, 255, 255, 0.06)',
                      border: '1px solid rgba(255, 255, 255, 0.12)',
                      color: '#F5F5F5',
                      fontSize: '1rem',
                      height: 56,
                      '&::placeholder': {
                        color: '#737373',
                      },
                    },
                  }}
                />
                <Button
                  size="lg"
                  onClick={handleSearch}
                  loading={loading}
                  style={{
                    background: 'linear-gradient(135deg, #64B5F6, #42A5F5)',
                    color: '#141414',
                    fontWeight: 700,
                    border: 'none',
                    height: 56,
                    paddingLeft: 24,
                    paddingRight: 24,
                  }}
                  rightSection={<IconArrowRight size={18} />}
                >
                  Cek
                </Button>
              </Group>
            </Box>
          </Stack>
        </Container>
      </Box>

      {/* Results */}
      <Container size="sm" py={48}>
        {error && (
          <Paper px="md" py="sm" radius="md" mb="md" style={{ background: 'rgba(255,107,107,0.08)', border: '1px solid rgba(255,107,107,0.3)' }}>
            <Text size="sm" fw={600} c="#FF8A80" ta="center">
              {error?.code === 'permission-denied'
                ? 'Lookup blocked — ask the owner to deploy the latest Firestore rules.'
                : error.message || 'Lookup failed. Try again.'}
            </Text>
          </Paper>
        )}
        {loading ? (
          <Stack align="center" py={60}>
            <Loader color="blue" size="lg" />
            <Text size="sm" c="dimmed">Mencari pesanan Anda...</Text>
          </Stack>
        ) : hasSearched ? (
          results.length > 0 ? (
            <Stack gap="md">
              <Text size="sm" c="dimmed" fw={500}>
                Ditemukan {results.length} pesanan
              </Text>
              {results.map((order, i) => (
                <Paper
                  key={order.id}
                  p="xl"
                  radius="lg"
                  className={`animate-fade-in-up stagger-${i + 1}`}
                  style={{
                    background:
                      order.paymentStatus === 'Paid'
                        ? 'linear-gradient(145deg, rgba(45,212,168,0.04) 0%, rgba(255,255,255,0.02) 100%)'
                        : 'linear-gradient(145deg, rgba(255,107,107,0.04) 0%, rgba(255,255,255,0.02) 100%)',
                    border: `1px solid ${
                      order.paymentStatus === 'Paid'
                        ? 'rgba(45, 212, 168, 0.15)'
                        : 'rgba(255, 107, 107, 0.15)'
                    }`,
                  }}
                >
                  {/* Header */}
                  <Group justify="space-between" mb="md" wrap="wrap">
                    <div>
                      <Text size="xl" fw={700}>
                        {order.customerName}
                      </Text>
                      <Group gap="xs" mt={4}>
                        <Text size="xs" c="dimmed">
                          {order.orderId}
                        </Text>
                        <Text size="xs" c="dimmed">
                          • {dayjs(order.createdAt).format('DD MMM YYYY, HH:mm')}
                        </Text>
                      </Group>
                    </div>
                    <PaymentBadge status={order.paymentStatus || 'Unpaid'} size="lg" />
                  </Group>

                  <Divider
                    color={
                      order.paymentStatus === 'Paid'
                        ? 'rgba(45, 212, 168, 0.1)'
                        : 'rgba(255, 107, 107, 0.1)'
                    }
                    my="md"
                  />

                  {/* Items Table */}
                  <Table
                    horizontalSpacing="md"
                    verticalSpacing="sm"
                    styles={{
                      table: { borderColor: 'transparent' },
                      th: {
                        color: '#737373',
                        fontSize: '0.75rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.08em',
                        fontWeight: 700,
                        borderBottom: '1px solid rgba(255,255,255,0.06)',
                      },
                      td: {
                        borderBottom: '1px solid rgba(255,255,255,0.03)',
                      },
                    }}
                  >
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>Item</Table.Th>
                        <Table.Th style={{ textAlign: 'center' }}>Qty</Table.Th>
                        <Table.Th style={{ textAlign: 'right' }}>Price</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {(order.items || []).map((item, idx) => (
                        <Table.Tr key={idx}>
                          <Table.Td>
                            <Text size="sm" fw={500}>{item.name || 'Unknown Item'}</Text>
                          </Table.Td>
                          <Table.Td style={{ textAlign: 'center' }}>
                            <Badge variant="light" color="gray" size="sm">{item.qty || 1}</Badge>
                          </Table.Td>
                          <Table.Td style={{ textAlign: 'right' }}>
                            <Text size="sm" fw={500}>{formatCurrency(item.price || 0)}</Text>
                          </Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>

                  <Divider color="rgba(255,255,255,0.06)" my="md" />

                  {/* Total */}
                  <Group justify="space-between">
                    <Text size="sm" fw={600} c="dimmed">
                      Total
                    </Text>
                    <Text size="xl" fw={800} className="gradient-text">
                      {formatCurrency(order.totalAmount || 0)}
                    </Text>
                  </Group>

                  {/* Spice Level & Order Status */}
                  <Group justify="space-between" mt="sm" wrap="wrap">
                    <Group gap="xs">
                      {(() => {
                        const level = order.spiceLevel || 'Normal';
                        const colorMap = { Mild: 'green', Normal: 'blue', Spicy: 'orange', 'Extra Spicy': 'red' };
                        return (
                          <Badge size="sm" variant="light" color={colorMap[level] || 'gray'}
                            leftSection={<IconFlame size={12} />}
                          >
                            {level}
                          </Badge>
                        );
                      })()}
                    </Group>

                    {/* Order Status */}
                    <Badge
                      variant="light"
                      color={
                        order.orderStatus === 'Delivered'
                          ? 'teal'
                          : order.orderStatus === 'Cooking'
                          ? 'orange'
                          : 'gray'
                      }
                      size="sm"
                    >
                      {order.orderStatus || 'Pending'}
                    </Badge>
                  </Group>
                </Paper>
              ))}
            </Stack>
          ) : (
            <Stack align="center" py={60} className="animate-fade-in-up">
              <Box
                style={{
                  width: 80,
                  height: 80,
                  borderRadius: 24,
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <IconSearch size={32} stroke={1} color="#525252" />
              </Box>
              <Text size="lg" fw={600} c="dimmed">
                Pesanan tidak ditemukan
              </Text>
              <Text size="sm" c="dimmed" ta="center" maw={320}>
                Kami tidak menemukan pesanan dengan nama "{searchQuery}".
                Pastikan nama yang dimasukkan sudah benar.
              </Text>
            </Stack>
          )
        ) : (
          <Stack align="center" py={60} className="animate-fade-in">
            <Box
              style={{
                width: 80,
                height: 80,
                borderRadius: 24,
                background: 'rgba(255, 193, 7, 0.05)',
                border: '1px solid rgba(255, 193, 7, 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <IconSearch size={32} stroke={1} color="#FFB300" />
            </Box>
            <Text size="lg" fw={600} c="dimmed">
              Cek Status Pesanan
            </Text>
            <Text size="sm" c="dimmed" ta="center" maw={320}>
              Masukkan nama Anda di atas untuk melihat status pembayaran dan detail pesanan.
            </Text>
          </Stack>
        )}
      </Container>
    </div>
  );
}
