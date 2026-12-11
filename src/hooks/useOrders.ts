import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  where,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db } from '../firebase';
import { normalizeOrder, type Order } from '../lib/orders';
import { addDays, COLLECTIONS, HISTORY_PAGE_SIZE, LIVE_WINDOW_DAYS, startOfJakartaDay } from '../shared';

/**
 * Live listener on the last 30 Jakarta days (cheap and realtime, so new DonburiX
 * orders appear instantly) plus older pages loaded on demand for accounting.
 */
export function useOrders() {
  const [live, setLive] = useState<Order[]>([]);
  const [history, setHistory] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyDone, setHistoryDone] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [historyError, setHistoryError] = useState<Error | null>(null);
  const cursor = useRef<QueryDocumentSnapshot | null>(null);
  const windowStart = useMemo(() => addDays(startOfJakartaDay(), -LIVE_WINDOW_DAYS), []);

  useEffect(
    () =>
      onSnapshot(
        query(collection(db, COLLECTIONS.ORDERS), where('createdAt', '>=', windowStart), orderBy('createdAt', 'desc')),
        (snap) => {
          setLive(snap.docs.map((d) => normalizeOrder(d.id, d.data())));
          setError(null);
          setLoading(false);
        },
        (err) => {
          setError(err);
          setLoading(false);
        },
      ),
    [windowStart],
  );

  const loadOlder = useCallback(async () => {
    if (historyLoading || historyDone) return;
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const constraints = [
        where('createdAt', '<', windowStart),
        orderBy('createdAt', 'desc'),
        ...(cursor.current ? [startAfter(cursor.current)] : []),
        limit(HISTORY_PAGE_SIZE),
      ];
      const snap = await getDocs(query(collection(db, COLLECTIONS.ORDERS), ...constraints));
      cursor.current = snap.docs.at(-1) ?? cursor.current;
      if (snap.size < HISTORY_PAGE_SIZE) setHistoryDone(true);
      const page = snap.docs.map((d) => normalizeOrder(d.id, d.data()));
      setHistory((prev) => {
        const seen = new Set(prev.map((o) => o.id));
        return [...prev, ...page.filter((o) => !seen.has(o.id))];
      });
    } catch (err) {
      // Kept apart from `error` so a failed page never hides the live orders.
      setHistoryError(err as Error);
    } finally {
      setHistoryLoading(false);
    }
  }, [historyLoading, historyDone, windowStart]);

  /**
   * Older pages are one-shot reads, so apply a successful write to them locally.
   * Live orders update through their listener and are untouched here.
   */
  const patchHistory = useCallback((ids: readonly string[], patch: Partial<Order>) => {
    const targets = new Set(ids);
    setHistory((prev) => prev.map((o) => (targets.has(o.id) ? { ...o, ...patch } : o)));
  }, []);

  const orders = useMemo(() => [...live, ...history], [live, history]);

  return {
    orders,
    live,
    loading,
    error,
    loadOlder,
    patchHistory,
    historyLoading,
    historyDone,
    historyError,
    hasHistory: history.length > 0,
  };
}
