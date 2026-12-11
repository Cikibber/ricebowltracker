import type { ReactNode } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';

interface Props {
  label: string;
  value: ReactNode;
  note?: ReactNode;
}

/** A figure and its label, tabular numerals, no decoration. */
export function Figure({ label, value, note }: Props) {
  return (
    <Stack gap={0.5}>
      <Text type="supporting" color="secondary">{label}</Text>
      <Text size="xl" weight="bold" hasTabularNumbers>{value}</Text>
      {note && <Text type="supporting" color="secondary">{note}</Text>}
    </Stack>
  );
}
