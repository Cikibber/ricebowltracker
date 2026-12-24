import { useEffect, useMemo, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { useToast } from '@astryxdesign/core/Toast';
import { db } from '../../firebase';
import { useAuth } from '../../hooks/useAuth';
import { useOrders } from '../../hooks/useOrders';
import { markOrdersPaid, type Order } from '../../lib/orders';
import { PAYMENT_STATUS } from '../../shared/constants';
import { DataRegion } from './components/DataRegion';
import { downloadText } from './lib/download';
import { applyFilters, hasActiveFilters, parseFilters } from './lib/filters';
import { csvFilename, errorText, ordersCsv } from './lib/orderMeta';
import { useUrlParams } from './lib/useUrlParams';
import { useOrderActions } from './lib/useOrderActions';
import { BulkBar } from './orders/BulkBar';
import { OrderDrawer, type DrawerTask } from './orders/OrderDrawer';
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
  const {
    orders, loading, error, loadOlder, loadUnpaid, patchHistory,
    historyLoading, historyDone, historyError, extraLoading, extraError,
  } = useOrders();
  const { user } = useAuth();
  const showToast = useToast();
  const { busyIds, changeStatus, togglePaid } = useOrderActions();
  const { params, setParam, clearParams } = useUrlParams();
  const [task, setTask] = useState<DrawerTask | null>(null);
  const filters = useMemo(() => parseFilters(params), [params]);
  const visible = useMemo(() => applyFilters(orders, filters), [orders, filters]);

  // "Unpaid" must match the all-time Owed figure, so fetch debts older than the live window too.
  const isUnpaidView = filters.payment === PAYMENT_STATUS.UNPAID;
  useEffect(() => {
    if (isUnpaidView) void loadUnpaid();
  }, [isUnpaidView, loadUnpaid]);

  async function markPaid(targets: Order[]) {
    const { paidIds, failed } = await markOrdersPaid(db, targets, user?.uid ?? '');
    patchHistory(paidIds, { paymentStatus: PAYMENT_STATUS.PAID, paidAt: new Date() });
    if (failed > 0) showToast({ body: `${paidIds.length} marked paid, ${failed} failed. Try those again.`, type: 'error' });
    else showToast({ body: `${paidIds.length} orders marked paid` });
  }

  const isFiltered = hasActiveFilters(filters);
  return (
    <>
      <Stack direction="horizontal" gap={3} hAlign="between" vAlign="center" wrap="wrap">
        <Heading level={1}>Orders</Heading>
        <Button label="New order" variant="primary" onClick={() => setTask({ kind: 'new' })} />
      </Stack>
      <OrderFilters filters={filters} onChange={setParam} onClear={clearParams} isActive={isFiltered} />
      {isUnpaidView && extraError && (
        <Banner
          status="error"
          title="Older unpaid orders are missing from this list"
          description={errorText(extraError)}
          endContent={<Button label="Try again" size="sm" isLoading={extraLoading} onClick={() => void loadUnpaid()} />}
          collapsible={false}
        />
      )}
      <DataRegion
        isLoading={loading || (isUnpaidView && extraLoading)}
        error={error}
        isEmpty={visible.length === 0}
        emptyTitle={isFiltered ? 'No orders match' : 'No orders yet'}
        emptyDescription={isFiltered ? 'Loaded orders do not match these filters.' : 'Orders you add, and DonburiX orders, appear here.'}
        emptyAction={isFiltered ? <Button label="Show all orders" onClick={clearParams} /> : undefined}
      >
        <BulkBar orders={visible} onMarkPaid={markPaid} onExport={() => downloadText(csvFilename(filters), ordersCsv(visible))} />
        <OrdersTable orders={visible} busyIds={busyIds} onStatus={changeStatus} onTogglePaid={togglePaid} onOpen={setTask} />
      </DataRegion>
      {!loading && !error && <HistoryFooter onLoad={() => void loadOlder()} isLoading={historyLoading} isDone={historyDone} error={historyError} />}
      {task && <OrderDrawer task={task} onClose={() => setTask(null)} />}
    </>
  );
}
