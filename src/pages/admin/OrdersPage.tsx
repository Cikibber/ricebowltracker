import { useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { useToast } from '@astryxdesign/core/Toast';
import { db } from '../../firebase';
import { useAuth } from '../../hooks/useAuth';
import { useMenu } from '../../hooks/useMenu';
import { useOrders } from '../../hooks/useOrders';
import { isCollectible, markOrdersPaid, type Order } from '../../lib/orders';
import { PAYMENT_STATUS } from '../../shared/constants';
import { DataRegion } from './components/DataRegion';
import { downloadText } from './lib/download';
import { applyFilters, hasActiveFilters, parseFilters } from './lib/filters';
import { csvFilename, errorText, ordersCsv } from './lib/orderMeta';
import { useUrlParams } from './lib/useUrlParams';
import { useOrderActions } from './lib/useOrderActions';
import { BulkBar } from './orders/BulkBar';
import { NewOrderDrawer } from './orders/NewOrderDrawer';
import { OrderFilters } from './orders/OrderFilters';
import { OrdersTable } from './orders/OrdersTable';

type HistoryFooterProps = { onLoad: () => void; isLoading: boolean; isDone: boolean; error: Error | null };

function HistoryFooter({ onLoad, isLoading, isDone, error }: HistoryFooterProps) {
  if (isDone) return <Text color="secondary">All older orders are loaded.</Text>;
  if (error) {
    return (
      <Stack direction="horizontal" gap={3} vAlign="center" wrap="wrap">
        <Button label="Try again" isLoading={isLoading} onClick={onLoad} />
        <Text color="secondary">Could not load older orders: {errorText(error)}</Text>
      </Stack>
    );
  }
  return (
    <Stack direction="horizontal" gap={3} vAlign="center" wrap="wrap">
      <Button label="Load older" isLoading={isLoading} onClick={onLoad} />
      <Text color="secondary">The last 30 days are live. Older orders load in pages.</Text>
    </Stack>
  );
}

export default function OrdersPage() {
  const { orders, loading, error, loadOlder, patchHistory, historyLoading, historyDone, historyError } = useOrders();
  const { priceBook } = useMenu();
  const { user } = useAuth();
  const showToast = useToast();
  const { busyId, changeStatus, togglePaid } = useOrderActions({ onApplied: patchHistory });
  const { params, setParam, clearParams } = useUrlParams();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const filters = useMemo(() => parseFilters(params), [params]);
  const visible = useMemo(() => applyFilters(orders, filters), [orders, filters]);

  async function markPaid(targets: Order[]) {
    try {
      const n = await markOrdersPaid(db, targets, user?.uid ?? '');
      patchHistory(targets.filter(isCollectible).map((o) => o.id), { paymentStatus: PAYMENT_STATUS.PAID });
      showToast({ body: `${n} orders marked paid` });
    } catch (err) {
      showToast({ body: errorText(err), type: 'error' });
    }
  }

  const isFiltered = hasActiveFilters(filters);
  return (
    <>
      <Stack direction="horizontal" gap={3} hAlign="between" vAlign="center" wrap="wrap">
        <Heading level={1}>Orders</Heading>
        <Button label="New order" variant="primary" onClick={() => setIsDrawerOpen(true)} />
      </Stack>
      <OrderFilters filters={filters} onChange={setParam} onClear={clearParams} isActive={isFiltered} />
      <DataRegion
        isLoading={loading}
        error={error}
        isEmpty={visible.length === 0}
        emptyTitle={isFiltered ? 'No orders match' : 'No orders yet'}
        emptyDescription={isFiltered ? 'Loaded orders do not match these filters.' : 'Orders you add, and DonburiX orders, appear here.'}
        emptyAction={isFiltered ? <Button label="Show all orders" onClick={clearParams} /> : undefined}
      >
        <BulkBar orders={visible} onMarkPaid={markPaid} onExport={() => downloadText(csvFilename(filters), ordersCsv(visible))} />
        <OrdersTable orders={visible} busyId={busyId} onStatus={changeStatus} onTogglePaid={togglePaid} />
      </DataRegion>
      {!loading && !error && <HistoryFooter onLoad={() => void loadOlder()} isLoading={historyLoading} isDone={historyDone} error={historyError} />}
      <NewOrderDrawer isOpen={isDrawerOpen} onOpenChange={setIsDrawerOpen} priceBook={priceBook} />
    </>
  );
}
