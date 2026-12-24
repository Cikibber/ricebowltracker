import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { useOrders } from '../../../hooks/useOrders';
import { beep, createAudio } from '../lib/beep';
import { newDonburixIds } from '../lib/orderMeta';

const BASE_TITLE = 'RiceBowl Kitchen';

interface NewOrderAlertState {
  newCount: number;
  markSeen: () => void;
  isSoundOn: boolean;
  toggleSound: (next: boolean) => void;
}

const AlertContext = createContext<NewOrderAlertState | null>(null);

/**
 * DonburiX orders that arrived after the admin opened (or since "Mark seen"): toast,
 * beep and a count in the tab title. Lives above the pages, so changing tab neither
 * turns the sound off nor hides an order that came in meanwhile.
 */
export function NewOrderAlerts({ children }: { children: ReactNode }) {
  const { live, loading } = useOrders();
  const showToast = useToast();
  const [audio, setAudio] = useState<AudioContext | null>(null);
  const [baseline, setBaseline] = useState<ReadonlySet<string> | null>(null);
  const announced = useRef<ReadonlySet<string>>(new Set());

  // Adjusting state during render (not in an effect) when the first snapshot lands.
  if (!loading && baseline === null) setBaseline(new Set(live.map((o) => o.id)));

  const freshIds = baseline ? newDonburixIds(baseline, live) : [];
  const freshKey = freshIds.join(',');

  useEffect(() => {
    const ids = freshKey ? freshKey.split(',') : [];
    const unannounced = ids.filter((id) => !announced.current.has(id));
    if (unannounced.length === 0) return;
    announced.current = new Set([...announced.current, ...unannounced]);
    const refs = live.filter((o) => unannounced.includes(o.id)).map((o) => o.orderId);
    showToast({ body: `New DonburiX order: ${refs.join(', ')}`, uniqueID: `dx-${unannounced.join('-')}` });
    beep(audio);
  }, [freshKey, live, showToast, audio]);

  useEffect(() => {
    document.title = freshIds.length > 0 ? `(${freshIds.length} new) ${BASE_TITLE}` : BASE_TITLE;
  }, [freshIds.length]);

  useEffect(() => () => void audio?.close().catch(() => undefined), [audio]);

  function toggleSound(next: boolean) {
    const ctx = next ? createAudio() : null;
    if (next && !ctx) showToast({ body: 'Sound is not supported in this browser.', type: 'error' });
    beep(ctx); // proves it is audible, and unlocks audio on iPhone while we have the tap
    setAudio(ctx);
  }

  const markSeen = () => setBaseline(new Set(live.map((o) => o.id)));
  return (
    <AlertContext.Provider value={{ newCount: freshIds.length, markSeen, isSoundOn: audio !== null, toggleSound }}>
      {children}
    </AlertContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useNewOrderAlerts(): NewOrderAlertState {
  const ctx = useContext(AlertContext);
  if (!ctx) throw new Error('useNewOrderAlerts must be used inside <NewOrderAlerts>');
  return ctx;
}
