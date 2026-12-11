import { useEffect, useRef, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import type { Order } from '../../../lib/orders';
import { beep } from '../lib/beep';
import { newDonburixIds } from '../lib/orderMeta';

const BASE_TITLE = 'Today - RiceBowl Kitchen';

/**
 * DonburiX orders that arrived after the page loaded (or since "Mark seen").
 * The baseline is the set of ids present at the first loaded snapshot.
 */
export function useNewOrderAlert(orders: readonly Order[], isReady: boolean, audio: AudioContext | null) {
  const [baseline, setBaseline] = useState<ReadonlySet<string> | null>(null);
  const announced = useRef<ReadonlySet<string>>(new Set());
  const showToast = useToast();

  // Adjusting state during render (not in an effect) when the first snapshot lands.
  if (isReady && baseline === null) setBaseline(new Set(orders.map((o) => o.id)));

  const freshIds = baseline ? newDonburixIds(baseline, orders) : [];
  const freshKey = freshIds.join(',');

  useEffect(() => {
    const ids = freshKey ? freshKey.split(',') : [];
    const unannounced = ids.filter((id) => !announced.current.has(id));
    if (unannounced.length === 0) return;
    announced.current = new Set([...announced.current, ...unannounced]);
    const refs = orders.filter((o) => unannounced.includes(o.id)).map((o) => o.orderId);
    showToast({ body: `New DonburiX order: ${refs.join(', ')}`, uniqueID: `dx-${unannounced.join('-')}` });
    beep(audio);
  }, [freshKey, orders, showToast, audio]);

  useEffect(() => {
    document.title = freshIds.length > 0 ? `(${freshIds.length} new) ${BASE_TITLE}` : BASE_TITLE;
  }, [freshIds.length]);

  useEffect(() => () => {
    document.title = 'RiceBowl Kitchen';
  }, []);

  const markSeen = () => setBaseline(new Set(orders.map((o) => o.id)));
  return { newCount: freshIds.length, markSeen };
}
