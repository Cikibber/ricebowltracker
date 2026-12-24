import { Collapsible } from '@astryxdesign/core/Collapsible';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Table, type TableColumn } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { formatRupiah } from '../../../lib/format';
import type { DayPoint } from '../lib/reports';

const VIEW_W = 300;
const VIEW_H = 100;
const GAP = 2;

type Row = { id: string; day: string; total: string };

const dayLabel = (iso: string) => {
  const [, m, d] = iso.split('-');
  return `${Number(d)}/${Number(m)}`;
};

function Bars({ series }: { series: DayPoint[] }) {
  const max = Math.max(1, ...series.map((p) => p.total));
  const slot = VIEW_W / series.length;
  return (
    <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} width="100%" role="img" aria-label="Billed revenue per day, last 30 days">
      {series.map((p, i) => {
        const h = (p.total / max) * (VIEW_H - 1);
        const isToday = i === series.length - 1;
        return (
          <rect
            key={p.day}
            x={i * slot + GAP / 2}
            y={VIEW_H - h}
            width={slot - GAP}
            height={h}
            fill={isToday ? 'var(--color-accent)' : 'var(--color-border-emphasized)'}
          >
            <title>{`${dayLabel(p.day)}: ${formatRupiah(p.total)}`}</title>
          </rect>
        );
      })}
      <line x1={0} x2={VIEW_W} y1={VIEW_H} y2={VIEW_H} stroke="var(--color-border-emphasized)" strokeWidth={1} />
    </svg>
  );
}

const COLUMNS: TableColumn<Row>[] = [
  { key: 'day', header: 'Day' },
  { key: 'total', header: 'Billed', align: 'end', renderCell: (r) => <Text hasTabularNumbers>{r.total}</Text> },
];

/** Single series, so no legend: grey-green bars, today in the accent, figures in a table beneath. */
export function RevenueChart({ series }: { series: DayPoint[] }) {
  const max = Math.max(0, ...series.map((p) => p.total));
  const sum = series.reduce((s, p) => s + p.total, 0);
  const first = series[0];
  const last = series.at(-1);
  if (!first || !last) return null;
  return (
    <Stack gap={3}>
      <Heading level={2}>Last 30 days</Heading>
      <Text color="secondary" hasTabularNumbers>
        {`${formatRupiah(sum)} billed. Best day ${formatRupiah(max)}. Today is the dark green bar.`}
      </Text>
      <Bars series={series} />
      <Stack direction="horizontal" hAlign="between">
        <Text type="supporting" color="secondary">{dayLabel(first.day)}</Text>
        <Text type="supporting" color="secondary">Today</Text>
      </Stack>
      <Collapsible defaultIsOpen={false} trigger={<Text weight="semibold">Daily figures</Text>}>
        <Table<Row>
          data={[...series].reverse().map((p) => ({ id: p.day, day: dayLabel(p.day), total: formatRupiah(p.total) }))}
          columns={COLUMNS}
          idKey="id"
          density="compact"
        />
      </Collapsible>
    </Stack>
  );
}
