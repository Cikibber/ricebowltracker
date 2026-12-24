import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { Link } from '@astryxdesign/core/Link';
import { Stack } from '@astryxdesign/core/Stack';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { formatDate, formatRupiah } from '../../../lib/format';
import type { Receivables } from '../../../lib/orders';
import { Figure } from '../components/Figure';
import type { DayTotals } from '../lib/queue';

interface Props {
  totals: DayTotals;
  received: number;
  receivables: { data: Receivables | null; error: string };
  isOpen: boolean;
  isStoreLoading: boolean;
  onToggleOpen: (next: boolean) => Promise<void>;
  isSoundOn: boolean;
  onToggleSound: (next: boolean) => void;
  newCount: number;
  onMarkSeen: () => void;
  onNewOrder: () => void;
}

function ReceivablesFigure({ data, error }: Props['receivables']) {
  if (error) return <Figure label="Owed, all time" value="Unavailable" note={error} />;
  if (!data) return <Figure label="Owed, all time" value="Loading" />;
  return (
    <Figure
      label="Owed, all time"
      value={formatRupiah(data.amount)}
      note={<Link href="/admin/orders?payment=Unpaid">{`${data.count} unpaid orders`}</Link>}
    />
  );
}

export function TodayHeader(p: Props) {
  return (
    <Stack gap={4}>
      <Stack direction="horizontal" gap={3} hAlign="between" vAlign="center" wrap="wrap">
        <Stack gap={0.5}>
          <Heading level={1}>Today</Heading>
          <Text color="secondary">{formatDate(new Date())}</Text>
        </Stack>
        <Stack direction="horizontal" gap={4} vAlign="center" wrap="wrap">
          <Switch
            label={p.isOpen ? 'Store open' : 'Store closed'}
            value={p.isOpen}
            isDisabled={p.isStoreLoading}
            changeAction={p.onToggleOpen}
          />
          <Switch label="Sound on" value={p.isSoundOn} onChange={p.onToggleSound} />
          <Button label="New order" variant="primary" onClick={p.onNewOrder} />
        </Stack>
      </Stack>
      {p.newCount > 0 && (
        <Banner
          status="info"
          title={`${p.newCount} new DonburiX ${p.newCount === 1 ? 'order' : 'orders'}`}
          endContent={<Button label="Mark seen" size="sm" onClick={p.onMarkSeen} />}
          collapsible={false}
        />
      )}
      <Grid columns={{ minWidth: 150 }} gap={4}>
        <Figure label="Billed today" value={formatRupiah(p.totals.billed)} note={`${p.totals.count} orders`} />
        <Figure label="Received today" value={formatRupiah(p.received)} note="Payments marked today" />
        <ReceivablesFigure {...p.receivables} />
      </Grid>
    </Stack>
  );
}
