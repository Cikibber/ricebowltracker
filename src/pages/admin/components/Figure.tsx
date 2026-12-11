import type { ReactNode } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';

interface Props {
  label: string;
  value: ReactNode;
  note?: ReactNode;
}

/** A figure on a pandan panel, matching the storefront's step panels. */
export function Figure({ label, value, note }: Props) {
  return (
    <Card variant="muted" padding={4}>
      <Stack gap={0.5}>
        <Text type="supporting" color="secondary">{label}</Text>
        <Text size="xl" weight="bold" hasTabularNumbers>{value}</Text>
        {note && <Text type="supporting" color="secondary">{note}</Text>}
      </Stack>
    </Card>
  );
}
