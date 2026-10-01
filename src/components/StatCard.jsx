import { Paper, Group, Text, ThemeIcon } from '@mantine/core';

export default function StatCard({ icon: Icon, label, value, subValue, color = 'amber', gradient }) {
  return (
    <Paper
      p="xl"
      radius="lg"
      className="hover-lift"
      style={{
        background: gradient || 'rgba(255, 255, 255, 0.03)',
        border: '1px solid rgba(255, 255, 255, 0.06)',
        cursor: 'default',
      }}
    >
      <Group justify="space-between" align="flex-start">
        <div>
          <Text
            size="xs"
            tt="uppercase"
            fw={700}
            c="dimmed"
            style={{ letterSpacing: '0.08em' }}
          >
            {label}
          </Text>
          <Text
            size="2rem"
            fw={800}
            mt={8}
            style={{
              lineHeight: 1.1,
              background: `linear-gradient(135deg, var(--mantine-color-${color}-4), var(--mantine-color-${color}-6))`,
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
            }}
          >
            {value}
          </Text>
          {subValue && (
            <Text size="sm" c="dimmed" mt={4}>
              {subValue}
            </Text>
          )}
        </div>
        <ThemeIcon
          size={52}
          radius="xl"
          variant="light"
          color={color}
          style={{ opacity: 0.8 }}
        >
          <Icon size={26} stroke={1.5} />
        </ThemeIcon>
      </Group>
    </Paper>
  );
}
