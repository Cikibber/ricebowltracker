import { useEffect, useMemo, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { useOrders } from '../../hooks/useOrders';
import { saveStoreSettings, useStoreSettings } from '../../hooks/useStoreSettings';
import { DataRegion } from './components/DataRegion';
import { createAudio } from './lib/beep';
import { errorText } from './lib/orderMeta';
import { dayTotals, groupQueue, todaysOrders } from './lib/queue';
import { useJakartaDay } from './lib/useJakartaDay';
import { useOrderActions } from './lib/useOrderActions';
import { useReceivables } from './lib/useReceivables';
import { QueueBoard } from './today/QueueBoard';
import { TodayHeader } from './today/TodayHeader';
import { useNewOrderAlert } from './today/useNewOrderAlert';

export default function TodayPage() {
  const { live, loading, error } = useOrders();
  const { settings, loading: isStoreLoading } = useStoreSettings();
  const receivables = useReceivables();
  const { busyId, changeStatus, togglePaid } = useOrderActions();
  const day = useJakartaDay();
  const { refresh: refreshReceivables } = receivables;

  // Any order write (new, paid, cancelled, from either app) arrives as a live
  // snapshot, so re-read the all-time total then. One aggregate read each time.
  useEffect(() => {
    if (!loading) refreshReceivables();
  }, [live, loading, refreshReceivables]);
  const showToast = useToast();
  const [audio, setAudio] = useState<AudioContext | null>(null);
  const { newCount, markSeen } = useNewOrderAlert(live, !loading, audio);

  // `day` is a dependency so the queue rolls over at Jakarta midnight.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const today = useMemo(() => todaysOrders(live), [live, day]);
  const groups = useMemo(() => groupQueue(today), [today]);

  async function handleToggleOpen(next: boolean) {
    try {
      await saveStoreSettings({ isOpen: next });
    } catch (err) {
      showToast({ body: errorText(err), type: 'error' });
    }
  }

  function handleToggleSound(next: boolean) {
    if (!next) {
      audio?.close().catch(() => undefined);
      setAudio(null);
      return;
    }
    const ctx = createAudio();
    if (!ctx) showToast({ body: 'Sound is not supported in this browser.', type: 'error' });
    setAudio(ctx);
  }

  return (
    <>
      <TodayHeader
        totals={dayTotals(today)}
        receivables={receivables}
        isOpen={settings.isOpen}
        isStoreLoading={isStoreLoading}
        onToggleOpen={handleToggleOpen}
        isSoundOn={audio !== null}
        onToggleSound={handleToggleSound}
        newCount={newCount}
        onMarkSeen={markSeen}
      />
      <DataRegion isLoading={loading} error={error} isEmpty={false} emptyTitle="">
        <QueueBoard groups={groups} busyId={busyId} onStatus={changeStatus} onTogglePaid={togglePaid} />
      </DataRegion>
    </>
  );
}
