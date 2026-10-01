import { Card, Image, Text, Badge, Group, Box } from '@mantine/core';
import { formatCurrency } from '../data/utils';

export default function MenuCard({ item, index = 0 }) {
  return (
    <Card
      className={`hover-lift animate-fade-in-up stagger-${(index % 8) + 1}`}
      padding={0}
      radius="lg"
      style={{
        background: 'rgba(255, 255, 255, 0.03)',
        border: '1px solid rgba(255, 255, 255, 0.06)',
        overflow: 'hidden',
        cursor: 'default',
      }}
    >
      {/* Image Section */}
      <Box
        style={{
          position: 'relative',
          overflow: 'hidden',
          height: 200,
          background: 'linear-gradient(145deg, rgba(255,193,7,0.05) 0%, rgba(255,87,34,0.03) 100%)',
        }}
      >
        <Image
          src={item.imagePath}
          alt={item.name}
          h={200}
          fallbackSrc={`https://placehold.co/400x200/1E1E1E/FFB300?text=${encodeURIComponent(item.name || 'Rice Bowl')}`}
          style={{
            objectFit: 'cover',
            transition: 'transform 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
          }}
          onMouseOver={(e) => { e.currentTarget.style.transform = 'scale(1.08)'; }}
          onMouseOut={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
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
              background: 'rgba(0, 0, 0, 0.6)',
              backdropFilter: 'blur(2px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Badge size="xl" color="dark" variant="filled" radius="md" style={{ fontSize: '0.85rem' }}>
              Sold Out
            </Badge>
          </Box>
        )}

        {/* Category tag */}
        <Badge
          size="sm"
          variant="filled"
          color="dark"
          style={{
            position: 'absolute',
            top: 12,
            left: 12,
            background: 'rgba(0, 0, 0, 0.6)',
            backdropFilter: 'blur(8px)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
          }}
        >
          {item.category || 'Uncategorized'}
        </Badge>
      </Box>

      {/* Content */}
      <Box p="lg">
        <Group justify="space-between" align="flex-start" mb={8}>
          <Text fw={700} size="lg" style={{ flex: 1, lineHeight: 1.3 }}>
            {item.name || 'Unnamed Item'}
          </Text>
          {item.isAvailable !== false && (
            <Box
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: '#2DD4A8',
                boxShadow: '0 0 8px rgba(45, 212, 168, 0.5)',
                flexShrink: 0,
                marginTop: 6,
              }}
            />
          )}
        </Group>

        <Text size="sm" c="dimmed" lineClamp={2} mb="md" style={{ lineHeight: 1.6 }}>
          {item.description || 'No description available.'}
        </Text>

        <Group justify="space-between" align="center">
          <Text
            size="xl"
            fw={800}
            className="gradient-text"
          >
            {formatCurrency(item.price || 0)}
          </Text>
          <Badge
            size="sm"
            variant="dot"
            color={item.isAvailable !== false ? 'teal' : 'gray'}
          >
            {item.isAvailable !== false ? 'Available' : 'Unavailable'}
          </Badge>
        </Group>
      </Box>
    </Card>
  );
}
