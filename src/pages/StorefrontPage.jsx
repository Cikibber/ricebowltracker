import {
  Container,
  Title,
  Text,
  Grid,
  Group,
  Box,
  Stack,
  Badge,
  Card,
  Image,
  ThemeIcon,
  Divider,
  Paper,
  SimpleGrid,
  Button,
} from '@mantine/core';
import {
  IconFlame,
  IconBowlFilled,
  IconTruck,
  IconClock,
  IconLeaf,
  IconStar,
  IconSparkles,
  IconChefHat,
  IconToolsKitchen2,
  IconBrandWhatsapp,
  IconCash,
  IconChecklist,
  IconMessageCircle,
} from '@tabler/icons-react';
import { useMemo } from 'react';
import { useMenu } from '../hooks/useMenu';
import { formatCurrency } from '../data/utils';

// ─── WhatsApp business number from env (international format, no "+") ───
const WHATSAPP_PHONE = import.meta.env.VITE_WA_NUMBER || '';

// ─── Feature highlights shown under the hero ───
const features = [
  {
    icon: IconChefHat,
    title: 'Homemade Quality',
    desc: 'Dibuat fresh setiap hari dengan bumbu racikan sendiri',
    color: '#FFB300',
  },
  {
    icon: IconLeaf,
    title: 'Bahan Segar',
    desc: 'Bahan berkualitas dipilih langsung dari pasar',
    color: '#2DD4A8',
  },
  {
    icon: IconTruck,
    title: 'Katering Tersedia',
    desc: 'Layanan katering untuk acara dan kebutuhan harian',
    color: '#64B5F6',
  },
  {
    icon: IconClock,
    title: 'Tepat Waktu',
    desc: 'Pengiriman on-time untuk kepuasan pelanggan',
    color: '#FF6B6B',
  },
];

// ─── Generate WhatsApp order link ───
function getWhatsAppLink(item) {
  const message = encodeURIComponent(
    `Halo RiceBowl Kitchen, saya ingin memesan:\n` +
    `• Menu: ${item.name} (${formatCurrency(item.price)})\n` +
    `• Jumlah porsi: \n` +
    `• Level pedas: (Normal / Pedas / Extra Pedas)\n` +
    `• Catatan & Alamat Pengiriman:\n\n` +
    `Mohon info total dan pembayarannya ya. Terima kasih!`
  );
  return `https://wa.me/${WHATSAPP_PHONE}?text=${message}`;
}

// ─── Enhanced MenuCard Component with WhatsApp CTA ───
function EnhancedMenuCard({ item, index = 0 }) {
  const categoryColors = {
    'Rice Bowl': { bg: 'rgba(255, 179, 0, 0.15)', color: '#FFB300', icon: IconBowlFilled },
    Catering: { bg: 'rgba(100, 181, 246, 0.15)', color: '#64B5F6', icon: IconToolsKitchen2 },
  };

  const cat = categoryColors[item.category] || categoryColors['Rice Bowl'];
  const CatIcon = cat.icon;

  return (
    <Card
      className={`hover-lift animate-fade-in-up stagger-${(index % 8) + 1}`}
      padding={0}
      radius={20}
      id={`menu-card-${item.id}`}
      style={{
        background: 'rgba(255, 255, 255, 0.03)',
        border: '1px solid rgba(255, 255, 255, 0.06)',
        overflow: 'hidden',
        cursor: 'default',
        transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
      }}
    >
      {/* Image Section */}
      <Box
        style={{
          position: 'relative',
          overflow: 'hidden',
          height: 220,
          background:
            'linear-gradient(145deg, rgba(255,193,7,0.05) 0%, rgba(255,87,34,0.03) 100%)',
        }}
      >
        <Image
          src={item.imagePath}
          alt={item.name}
          h={220}
          fallbackSrc={`https://placehold.co/400x220/1E1E1E/FFB300?text=${encodeURIComponent(item.name || 'Rice Bowl')}`}
          style={{
            objectFit: 'cover',
            transition: 'transform 0.5s cubic-bezier(0.4, 0, 0.2, 1)',
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.transform = 'scale(1.1)';
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.transform = 'scale(1)';
          }}
        />

        {/* Gradient overlay at bottom */}
        <Box
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: 80,
            background:
              'linear-gradient(to top, rgba(20, 20, 20, 0.9), transparent)',
            pointerEvents: 'none',
          }}
        />

        {/* Availability overlay */}
        {item.isAvailable === false && (
          <Box
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0, 0, 0, 0.7)',
              backdropFilter: 'blur(4px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Badge
              size="xl"
              color="dark"
              variant="filled"
              radius="md"
              style={{ fontSize: '0.85rem' }}
            >
              Sold Out
            </Badge>
          </Box>
        )}

        {/* Category tag */}
        <Badge
          size="md"
          variant="filled"
          leftSection={<CatIcon size={12} />}
          style={{
            position: 'absolute',
            top: 14,
            left: 14,
            background: cat.bg,
            backdropFilter: 'blur(12px)',
            border: `1px solid ${cat.color}33`,
            color: cat.color,
            fontWeight: 700,
            fontSize: '0.7rem',
            letterSpacing: '0.03em',
          }}
        >
          {item.category || 'Uncategorized'}
        </Badge>

        {/* Price tag floating */}
        <Box
          style={{
            position: 'absolute',
            bottom: 14,
            right: 14,
            background: 'linear-gradient(135deg, #FFB300, #FF8F00)',
            borderRadius: 12,
            padding: '6px 14px',
            boxShadow: '0 4px 16px rgba(255, 179, 0, 0.3)',
          }}
        >
          <Text fw={800} size="md" style={{ color: '#141414' }}>
            {formatCurrency(item.price || 0)}
          </Text>
        </Box>
      </Box>

      {/* Content */}
      <Box p="xl" pt="lg">
        <Group justify="space-between" align="flex-start" mb={8}>
          <Text fw={800} size="xl" style={{ flex: 1, lineHeight: 1.3 }}>
            {item.name || 'Unnamed Item'}
          </Text>
          {item.isAvailable !== false && (
            <Box
              style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                background: '#2DD4A8',
                boxShadow: '0 0 12px rgba(45, 212, 168, 0.6)',
                flexShrink: 0,
                marginTop: 6,
                animation: 'pulse-glow 2s ease-in-out infinite',
              }}
            />
          )}
        </Group>

        <Text
          size="sm"
          c="dimmed"
          mb="lg"
          style={{ lineHeight: 1.7, minHeight: 60 }}
        >
          {item.description || 'No description available.'}
        </Text>

        <Divider
          color="dark.5"
          mb="md"
          style={{ opacity: 0.5 }}
        />

        {/* WhatsApp Order Button */}
        {item.isAvailable !== false ? (
          <Button
            fullWidth
            size="md"
            leftSection={<IconBrandWhatsapp size={20} />}
            disabled={!WHATSAPP_PHONE}
            title={WHATSAPP_PHONE ? 'Order via WhatsApp' : 'WhatsApp number not configured (VITE_WA_NUMBER)'}
            onClick={() => { if (WHATSAPP_PHONE) window.open(getWhatsAppLink(item), '_blank'); }}
            style={{
              background: 'linear-gradient(135deg, #25D366, #128C7E)',
              color: '#FFFFFF',
              fontWeight: 700,
              border: 'none',
              fontSize: '0.9rem',
              transition: 'all 0.3s ease',
            }}
            styles={{
              root: {
                '&:hover': {
                  transform: 'translateY(-2px)',
                  boxShadow: '0 6px 20px rgba(37, 211, 102, 0.35)',
                },
              },
            }}
          >
            Pesan via WhatsApp
          </Button>
        ) : (
          <Button
            fullWidth
            size="md"
            disabled
            variant="light"
            color="gray"
          >
            Tidak Tersedia
          </Button>
        )}
      </Box>
    </Card>
  );
}

export default function StorefrontPage() {
  const { menuItems, loading } = useMenu();

  // Only show available items — the catalog is curated to 2 active items
  const activeItems = useMemo(() => {
    return menuItems.filter((item) => item.isAvailable !== false);
  }, [menuItems]);

  return (
    <div>
      {/* ═══════════════════════════════════════════
          HERO SECTION
          ═══════════════════════════════════════════ */}
      <Box
        className="hero-pattern"
        py={100}
        style={{
          background:
            'linear-gradient(135deg, #1a1a2e 0%, #16213e 30%, #0f3460 60%, #1a1a2e 100%)',
          borderBottom: '1px solid rgba(255, 193, 7, 0.1)',
        }}
      >
        <Container size="xl">
          <Stack align="center" gap="xl">
            {/* Floating icon */}
            <Box
              className="animate-fade-in"
              style={{
                width: 90,
                height: 90,
                borderRadius: 28,
                background: 'linear-gradient(135deg, #FFB300, #FF8F00)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 12px 40px rgba(255, 179, 0, 0.35)',
                animation: 'float 3s ease-in-out infinite',
              }}
            >
              <IconBowlFilled size={44} color="#141414" />
            </Box>

            <Title
              order={1}
              ta="center"
              className="animate-fade-in-up"
              style={{
                fontSize: 'clamp(2.2rem, 5vw, 4rem)',
                fontWeight: 800,
                background:
                  'linear-gradient(135deg, #FFFDF7 0%, #FFE082 50%, #FFB300 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
                letterSpacing: '-0.02em',
              }}
            >
              Fresh Rice Bowls,
              <br />
              Made Daily
            </Title>

            <Text
              size="lg"
              c="dimmed"
              ta="center"
              maw={560}
              className="animate-fade-in-up stagger-2"
              style={{ lineHeight: 1.8, fontSize: '1.1rem' }}
            >
              Handcrafted with premium ingredients and bold flavors.
              <br />
              Pesan langsung via WhatsApp untuk pengalaman yang mudah! 🍚
            </Text>

            <Group gap="sm" className="animate-fade-in-up stagger-3">
              <Badge
                size="lg"
                variant="light"
                color="amber"
                leftSection={<IconFlame size={14} />}
                style={{
                  cursor: 'default',
                  padding: '8px 16px',
                  fontSize: '0.8rem',
                }}
              >
                {activeItems.length} Menu Available Today
              </Badge>
              <Badge
                size="lg"
                variant="light"
                color="teal"
                leftSection={<IconStar size={14} />}
                style={{
                  cursor: 'default',
                  padding: '8px 16px',
                  fontSize: '0.8rem',
                }}
              >
                Starting from {formatCurrency(25000)}
              </Badge>
            </Group>
          </Stack>
        </Container>
      </Box>

      {/* ═══════════════════════════════════════════
          FEATURES STRIP
          ═══════════════════════════════════════════ */}
      <Box
        py={40}
        style={{
          background: 'rgba(255, 255, 255, 0.01)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.04)',
        }}
      >
        <Container size="xl">
          <SimpleGrid
            cols={{ base: 2, md: 4 }}
            spacing="xl"
          >
            {features.map((feat, i) => (
              <Group
                key={feat.title}
                gap="md"
                align="flex-start"
                className={`animate-fade-in-up stagger-${i + 1}`}
              >
                <ThemeIcon
                  size={44}
                  radius={14}
                  variant="light"
                  style={{
                    background: `${feat.color}15`,
                    color: feat.color,
                    border: `1px solid ${feat.color}22`,
                    flexShrink: 0,
                  }}
                >
                  <feat.icon size={22} />
                </ThemeIcon>
                <div>
                  <Text fw={700} size="sm" mb={2}>
                    {feat.title}
                  </Text>
                  <Text size="xs" c="dimmed" style={{ lineHeight: 1.5 }}>
                    {feat.desc}
                  </Text>
                </div>
              </Group>
            ))}
          </SimpleGrid>
        </Container>
      </Box>

      {/* ═══════════════════════════════════════════
          MENU SECTION
          ═══════════════════════════════════════════ */}
      <Container size="xl" py={56}>
        {/* Section Header */}
        <Stack align="center" mb={40}>
          <Group gap={8}>
            <IconSparkles size={18} color="#FFB300" />
            <Text
              size="xs"
              tt="uppercase"
              fw={700}
              style={{
                letterSpacing: '0.2em',
                color: '#FFB300',
              }}
            >
              Our Menu
            </Text>
            <IconSparkles size={18} color="#FFB300" />
          </Group>
          <Title
            order={2}
            ta="center"
            fw={800}
            style={{
              fontSize: 'clamp(1.8rem, 4vw, 2.8rem)',
              background:
                'linear-gradient(135deg, #FFFDF7, #FFE082)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
            }}
          >
            Pilihan Menu Kami
          </Title>
          <Text size="md" c="dimmed" ta="center" maw={500} style={{ lineHeight: 1.7 }}>
            Setiap menu dibuat dengan sepenuh hati menggunakan bahan-bahan segar dan bumbu pilihan.
          </Text>
        </Stack>

        {/* Grid */}
        {loading ? (
          <Grid>
            {[...Array(2)].map((_, i) => (
              <Grid.Col span={{ base: 12, sm: 6 }} key={i}>
                <Box
                  h={440}
                  style={{
                    background: 'rgba(255, 255, 255, 0.03)',
                    borderRadius: 20,
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                    animation: 'shimmer 1.5s infinite linear',
                    backgroundSize: '200% 100%',
                    backgroundImage:
                      'linear-gradient(90deg, rgba(255,255,255,0.02) 0%, rgba(255,255,255,0.06) 50%, rgba(255,255,255,0.02) 100%)',
                  }}
                />
              </Grid.Col>
            ))}
          </Grid>
        ) : activeItems.length > 0 ? (
          <Grid gutter="xl" justify="center">
            {activeItems.map((item, index) => (
              <Grid.Col
                span={{ base: 12, sm: 6, lg: 5 }}
                key={item.id}
              >
                <EnhancedMenuCard item={item} index={index} />
              </Grid.Col>
            ))}
          </Grid>
        ) : (
          <Stack align="center" py={80}>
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
              <IconBowlFilled size={36} stroke={1.5} color="#525252" />
            </Box>
            <Text size="lg" fw={700} c="dimmed">
              Menu belum tersedia
            </Text>
            <Text size="sm" c="dimmed">
              Silakan cek kembali nanti.
            </Text>
          </Stack>
        )}

        {/* ═══════════════════════════════════════════
            CARA PEMESANAN — 3-Step WhatsApp Order Guide
            ═══════════════════════════════════════════ */}
        <Paper
          mt={64}
          p="xl"
          radius={20}
          className="animate-fade-in-up"
          style={{
            background:
              'linear-gradient(135deg, rgba(255, 179, 0, 0.04) 0%, rgba(255, 143, 0, 0.02) 100%)',
            border: '1px solid rgba(255, 179, 0, 0.1)',
          }}
        >
          <Stack gap="xl">
            {/* Title */}
            <Group gap="md">
              <ThemeIcon
                size={56}
                radius={18}
                variant="light"
                style={{
                  background: 'rgba(255, 179, 0, 0.1)',
                  color: '#FFB300',
                  border: '1px solid rgba(255, 179, 0, 0.15)',
                  flexShrink: 0,
                }}
              >
                <IconToolsKitchen2 size={28} />
              </ThemeIcon>
              <div>
                <Text fw={800} size="lg" mb={2}>
                  Cara Pemesanan
                </Text>
                <Text size="sm" c="dimmed">
                  Pesan dalam 3 langkah mudah!
                </Text>
              </div>
            </Group>

            {/* 3-Step Guide */}
            <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="lg">
              {/* Step 1 */}
              <Paper
                p="lg"
                radius={16}
                style={{
                  background: 'rgba(37, 211, 102, 0.04)',
                  border: '1px solid rgba(37, 211, 102, 0.1)',
                }}
              >
                <Group gap="md" mb="sm">
                  <ThemeIcon
                    size={40}
                    radius={12}
                    style={{
                      background: 'linear-gradient(135deg, #25D366, #128C7E)',
                      color: '#fff',
                    }}
                  >
                    <IconMessageCircle size={20} />
                  </ThemeIcon>
                  <div>
                    <Badge size="xs" variant="light" color="teal" mb={4}>Step 1</Badge>
                    <Text fw={700} size="sm">Chat Pesanan</Text>
                  </div>
                </Group>
                <Text size="xs" c="dimmed" style={{ lineHeight: 1.7 }}>
                  Klik tombol <Text span fw={700} c="teal">"Pesan via WhatsApp"</Text> pada menu
                  yang diinginkan. Isi jumlah porsi, level pedas, dan alamat pengiriman.
                </Text>
              </Paper>

              {/* Step 2 */}
              <Paper
                p="lg"
                radius={16}
                style={{
                  background: 'rgba(255, 179, 0, 0.04)',
                  border: '1px solid rgba(255, 179, 0, 0.1)',
                }}
              >
                <Group gap="md" mb="sm">
                  <ThemeIcon
                    size={40}
                    radius={12}
                    style={{
                      background: 'linear-gradient(135deg, #FFB300, #FF8F00)',
                      color: '#141414',
                    }}
                  >
                    <IconCash size={20} />
                  </ThemeIcon>
                  <div>
                    <Badge size="xs" variant="light" color="amber" mb={4}>Step 2</Badge>
                    <Text fw={700} size="sm">Transfer / QRIS</Text>
                  </div>
                </Group>
                <Text size="xs" c="dimmed" style={{ lineHeight: 1.7 }}>
                  Setelah konfirmasi dari admin, lakukan pembayaran via Transfer Bank atau QRIS
                  sesuai total yang diberikan.
                </Text>
              </Paper>

              {/* Step 3 */}
              <Paper
                p="lg"
                radius={16}
                style={{
                  background: 'rgba(100, 181, 246, 0.04)',
                  border: '1px solid rgba(100, 181, 246, 0.1)',
                }}
              >
                <Group gap="md" mb="sm">
                  <ThemeIcon
                    size={40}
                    radius={12}
                    style={{
                      background: 'linear-gradient(135deg, #64B5F6, #42A5F5)',
                      color: '#141414',
                    }}
                  >
                    <IconChecklist size={20} />
                  </ThemeIcon>
                  <div>
                    <Badge size="xs" variant="light" color="blue" mb={4}>Step 3</Badge>
                    <Text fw={700} size="sm">Cek Status</Text>
                  </div>
                </Group>
                <Text size="xs" c="dimmed" style={{ lineHeight: 1.7 }}>
                  Cek status pesanan & pembayaran Anda kapan saja di halaman{' '}
                  <Text
                    span
                    fw={700}
                    c="blue"
                    component="a"
                    href="/status"
                    style={{ textDecoration: 'underline' }}
                  >
                    /status
                  </Text>
                  .
                </Text>
              </Paper>
            </SimpleGrid>

            {/* Menu Price Badges */}
            <Group gap="md">
              {!loading &&
                activeItems.map((m) => (
                  <Badge
                    key={m.id}
                    size="lg"
                    variant="outline"
                    color="amber"
                    radius="md"
                    style={{
                      fontFamily: 'monospace',
                      padding: '6px 12px',
                      cursor: 'default',
                    }}
                  >
                    {m.name} → {formatCurrency(m.price)}
                  </Badge>
                ))}
            </Group>
          </Stack>
        </Paper>
      </Container>
    </div>
  );
}
