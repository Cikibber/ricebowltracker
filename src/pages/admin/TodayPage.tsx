import { useEffect, useMemo, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { useOrders } from '../../hooks/useOrders';
import { saveStoreSettings, useStoreSettings } from '../../hooks/useStoreSettings';
import { DataRegion } from './components/DataRegion';
import { errorText } from './lib/orderMeta';
import { dayTotals, groupQueue, receivedToday, todaysOrders, unfinishedEarlier } from './lib/queue';
import { useJakartaDay } from './lib/useJakartaDay';
import { useOrderActions } from './lib/useOrderActions';
import { useReceivables } from './lib/useReceivables';
import { QueueBoard } from './today/QueueBoard';
import { TodayHeader } from './today/TodayHeader';
import { useNewOrderAlerts } from './today/NewOrderAlerts';
import { OrderDrawer, type DrawerTask } from './orders/OrderDrawer';

export default function TodayPage() {
  const { orders, live, loading, error } = useOrders();
  const { settings, loading: isStoreLoading, error: storeError } = useStoreSettings();
  const receivables = useReceivables();
  const { busyIds, changeStatus, togglePaid } = useOrderActions();
  const day = useJakartaDay();
  const { refresh: refreshReceivables } = receivables;

  // Any order write (new, paid, cancelled, from either app) arrives as a live
  // snapshot, so re-read the all-time total then. One aggregate read each time.
  useEffect(() => {
    if (!loading) refreshReceivables();
  }, [live, loading, refreshReceivables]);
  const showToast = useToast();
  const alerts = useNewOrderAlerts();
  const [task, setTask] = useState<DrawerTask | null>(null);

  // `day` is a dependency so the queue rolls over at Jakarta midnight.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const today = useMemo(() => todaysOrders(live), [live, day]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const earlier = useMemo(() => unfinishedEarlier(live), [live, day]);
  const groups = useMemo(() => groupQueue(today), [today]);

  async function handleToggleOpen(next: boolean) {
    try {
      await saveStoreSettings({ isOpen: next });
    } catch (err) {
      showToast({ body: errorText(err), type: 'error' });
    }
  }

  return (
    <>
      <TodayHeader
        totals={dayTotals(today)}
        received={receivedToday(orders)}
        receivables={receivables}
        isOpen={settings.isOpen}
        isStoreLoading={isStoreLoading || storeError !== null}
        onToggleOpen={handleToggleOpen}
        isSoundOn={alerts.isSoundOn}
        onToggleSound={alerts.toggleSound}
        newCount={alerts.newCount}
        onMarkSeen={alerts.markSeen}
        onNewOrder={() => setTask({ kind: 'new' })}
      />
      <DataRegion isLoading={loading} error={error} isEmpty={false} emptyTitle="">
        <QueueBoard groups={groups} earlier={earlier} busyIds={busyIds} onStatus={changeStatus} onTogglePaid={togglePaid} onOpen={setTask} />
      </DataRegion>
      {task && <OrderDrawer task={task} onClose={() => setTask(null)} />}
    </>
  );
}
