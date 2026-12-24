import { useEffect, useMemo } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Stack } from '@astryxdesign/core/Stack';
import { useOrders } from '../../hooks/useOrders';
import { formatRupiah } from '../../lib/format';
import { DataRegion } from './components/DataRegion';
import { DateField } from './components/DateField';
import { Figure } from './components/Figure';
import { changeNote, dailySeries, previousRange, productMix, rangeFor, type DateRange, type RangePreset } from './lib/reports';
import { errorText } from './lib/orderMeta';
import { useJakartaDay } from './lib/useJakartaDay';
import { ProductMix } from './reports/ProductMix';
import { RevenueChart } from './reports/RevenueChart';
import { useRangeSummary } from './reports/useRangeSummary';
import { useUrlParams } from './lib/useUrlParams';

const PRESETS: { value: RangePreset; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'custom', label: 'Custom' },
];

const asPreset = (v: string | null): RangePreset => PRESETS.find((p) => p.value === v)?.value ?? 'today';

function Summary({ range, previous }: { range: DateRange; previous: DateRange & { label: string } }) {
  const { data, error, isLoading } = useRangeSummary(range.start, range.end);
  const before = useRangeSummary(previous.start, previous.end).data;
  if (error) return <Banner status="error" title="Could not load totals" description={error} />;
  if (isLoading || !data) return <Skeleton height="4rem" radius="none" />;
  return (
    <Grid columns={{ minWidth: 140 }} gap={4}>
      <Figure label="Billed" value={formatRupiah(data.billed)} note={before && changeNote(data.billed, before.billed, previous.label)} />
      <Figure label="Received" value={formatRupiah(data.received)} note="Payments marked in this range" />
      <Figure label="Still owed" value={formatRupiah(data.billed - data.collected)} note="On orders in this range" />
      <Figure label="Orders" value={String(data.orders)} />
      <Figure label="Cancelled" value={String(data.cancelled)} />
    </Grid>
  );
}

export default function ReportsPage() {
  const { params, setParam } = useUrlParams();
  const { orders, live, loading, error, loadSince, extraLoading, extraError } = useOrders();
  const day = useJakartaDay();
  const preset = asPreset(params.get('range'));
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  // Fixed per range and day: a `now` that moved every render would refetch forever.
  const { range, previous } = useMemo(() => {
    const now = new Date();
    const current = rangeFor(preset, now, from, to);
    return { range: current, previous: previousRange(preset, current, now) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, from, to, day]);

  useEffect(() => {
    if (!loading) void loadSince(range.start, range.end);
  }, [loading, loadSince, range]);

  const series = useMemo(() => dailySeries(live), [live]);
  const inRange = orders.filter((o) => o.createdAt >= range.start && o.createdAt < range.end);
  const note = extraLoading
    ? 'Loading older orders…'
    : extraError
      ? `Incomplete: older orders did not load. ${errorText(extraError)}`
      : undefined;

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
        <Summary range={range} previous={previous} />
      </Stack>
      <DataRegion isLoading={loading} error={error} isEmpty={false} emptyTitle="">
        <RevenueChart series={series} />
        <ProductMix rows={productMix(inRange)} note={note} />
      </DataRegion>
    </>
  );
}
