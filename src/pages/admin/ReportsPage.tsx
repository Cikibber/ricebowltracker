import { useMemo } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Stack } from '@astryxdesign/core/Stack';
import { useOrders } from '../../hooks/useOrders';
import { formatRupiah } from '../../lib/format';
import { LIVE_WINDOW_DAYS, addDays, startOfJakartaDay } from '../../shared';
import { DataRegion } from './components/DataRegion';
import { DateField } from './components/DateField';
import { Figure } from './components/Figure';
import { dailySeries, productMix, rangeFor, type RangePreset } from './lib/reports';
import { ProductMix } from './reports/ProductMix';
import { RevenueChart } from './reports/RevenueChart';
import { useRangeSummary } from './reports/useRangeSummary';
import { useUrlParams } from './lib/useUrlParams';

const PRESETS: { value: RangePreset; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'custom', label: 'Custom' },
];

const asPreset = (v: string | null): RangePreset => PRESETS.find((p) => p.value === v)?.value ?? 'today';

function Summary({ start, end }: { start: Date; end: Date }) {
  const { data, error, isLoading } = useRangeSummary(start, end);
  if (error) return <Banner status="error" title="Could not load totals" description={error} />;
  if (isLoading || !data) return <Skeleton height="4rem" radius="none" />;
  return (
    <Grid columns={{ minWidth: 140 }} gap={4}>
      <Figure label="Billed" value={formatRupiah(data.billed)} />
      <Figure label="Collected" value={formatRupiah(data.collected)} />
      <Figure label="Orders" value={String(data.orders)} />
      <Figure label="Cancelled" value={String(data.cancelled)} />
    </Grid>
  );
}

export default function ReportsPage() {
  const { params, setParam } = useUrlParams();
  const { orders, live, loading, error } = useOrders();
  const preset = asPreset(params.get('range'));
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const { start, end } = rangeFor(preset, new Date(), from, to);

  const series = useMemo(() => dailySeries(live), [live]);
  const inRange = orders.filter((o) => o.createdAt >= start && o.createdAt < end);
  const isBeyondLive = start < addDays(startOfJakartaDay(), -LIVE_WINDOW_DAYS);
  const note = isBeyondLive ? 'Counts only orders loaded on this device. Load older orders on the Orders page.' : undefined;

  return (
    <>
      <Heading level={1}>Reports</Heading>
      <Stack gap={3}>
        <SegmentedControl label="Range" value={preset} onChange={(v) => setParam('range', v)} layout="fill">
          {PRESETS.map((p) => <SegmentedControlItem key={p.value} value={p.value} label={p.label} />)}
        </SegmentedControl>
        {preset === 'custom' && (
          <Grid columns={{ minWidth: 160 }} gap={3}>
            <DateField label="From" value={from} onChange={(v) => setParam('from', v)} />
            <DateField label="To" value={to} onChange={(v) => setParam('to', v)} />
          </Grid>
        )}
        <Summary start={start} end={end} />
      </Stack>
      <DataRegion isLoading={loading} error={error} isEmpty={false} emptyTitle="">
        <RevenueChart series={series} />
        <ProductMix rows={productMix(inRange)} note={note} />
      </DataRegion>
    </>
  );
}
