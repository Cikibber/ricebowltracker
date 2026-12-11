import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Table, type TableColumn } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { formatRupiah } from '../../../lib/format';
import type { MixRow } from '../lib/reports';
import { EmptyState } from '@astryxdesign/core/EmptyState';

type Row = MixRow & { id: string };

const COLUMNS: TableColumn<Row>[] = [
  { key: 'name', header: 'Item' },
  { key: 'qty', header: 'Qty', align: 'end', renderCell: (r) => <Text hasTabularNumbers>{String(r.qty)}</Text> },
  { key: 'revenue', header: 'Revenue', align: 'end', renderCell: (r) => <Text hasTabularNumbers>{formatRupiah(r.revenue)}</Text> },
];

export function ProductMix({ rows, note }: { rows: MixRow[]; note?: string }) {
  return (
    <Stack gap={3}>
      <Heading level={2}>Product mix</Heading>
      {note && <Text color="secondary">{note}</Text>}
      <Table<Row>
        data={rows.map((r) => ({ ...r, id: r.name }))}
        columns={COLUMNS}
        idKey="id"
        density="compact"
        emptyState={<EmptyState title="No sales in this range" isCompact />}
      />
    </Stack>
  );
}
