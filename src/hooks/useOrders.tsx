import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
import { fetchOrdersBetween, fetchUnpaidOrders, normalizeOrder, type Order } from '../lib/orders';
import { addDays, COLLECTIONS, HISTORY_PAGE_SIZE, LIVE_WINDOW_DAYS, startOfJakartaDay } from '../shared';

/** Both lists without duplicates; `next` replaces rows already in `prev`. */
function mergeById(prev: readonly Order[], next: readonly Order[]): Order[] {
  const ids = new Set(next.map((o) => o.id));
  return [...prev.filter((o) => !ids.has(o.id)), ...next];
}

/**
 * Live listener on the last 30 Jakarta days (cheap and realtime, so new DonburiX
 * orders appear instantly) plus older pages loaded on demand for accounting.
 */
function useOrdersSource() {
  const [live, setLive] = useState<Order[]>([]);
  const [history, setHistory] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyDone, setHistoryDone] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [historyError, setHistoryError] = useState<Error | null>(null);
  const [extraError, setExtraError] = useState<Error | null>(null);
  const [extraPending, setExtraPending] = useState(0);
  const requested = useRef(new Set<string>());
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
      setHistory((prev) => mergeById(prev, page));
    } catch (err) {
      // Kept apart from `error` so a failed page never hides the live orders.
      setHistoryError(err as Error);
    } finally {
      setHistoryLoading(false);
    }
  }, [historyLoading, historyDone, windowStart]);

  /** Fetch a set of older orders once per session; a failed fetch can be asked for again. */
  const loadOnce = useCallback(async (key: string, fetchOrders: () => Promise<Order[]>) => {
    if (requested.current.has(key)) return;
    requested.current.add(key);
    setExtraPending((n) => n + 1);
    setExtraError(null);
    try {
      const page = await fetchOrders();
      setHistory((prev) => mergeById(prev, page));
    } catch (err) {
      requested.current.delete(key);
      setExtraError(err as Error);
    } finally {
      setExtraPending((n) => n - 1);
    }
  }, []);

  const loadUnpaid = useCallback(() => loadOnce('unpaid', () => fetchUnpaidOrders(db)), [loadOnce]);

  /** Orders from `start` up to the live window, so reports on older ranges are complete. */
  const loadSince = useCallback(
    async (start: Date, end: Date) => {
      const until = end < windowStart ? end : windowStart;
      if (start >= until) return;
      await loadOnce(`${start.getTime()}-${until.getTime()}`, () => fetchOrdersBetween(db, start, until));
    },
    [loadOnce, windowStart],
  );

  /**
   * Older pages are one-shot reads, so apply a successful write to them locally.
   * Live orders update through their listener and are untouched here.
   */
  const patchHistory = useCallback((ids: readonly string[], patch: Partial<Order>) => {
    const targets = new Set(ids);
    setHistory((prev) => prev.map((o) => (targets.has(o.id) ? { ...o, ...patch } : o)));
  }, []);

  // Live rows win: an order fetched as "unpaid" may have been paid since.
  const orders = useMemo(
    () => mergeById(history, live).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
    [live, history],
  );

  return useMemo(
    () => ({
      orders, live, loading, error, loadOlder, loadUnpaid, loadSince, patchHistory,
      historyLoading, historyDone, historyError, extraLoading: extraPending > 0, extraError,
    }),
    [
      orders, live, loading, error, loadOlder, loadUnpaid, loadSince, patchHistory,
      historyLoading, historyDone, historyError, extraPending, extraError,
    ],
  );
}

const OrdersContext = createContext<ReturnType<typeof useOrdersSource> | null>(null);

/**
 * One listener for the whole admin. Each screen used to open its own, which re-read
 * (and re-billed) the 30-day window on every tab change and dropped loaded history.
 */
export function OrdersProvider({ children }: { children: ReactNode }) {
  return <OrdersContext.Provider value={useOrdersSource()}>{children}</OrdersContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useOrders() {
  const ctx = useContext(OrdersContext);
  if (!ctx) throw new Error('useOrders must be used inside <OrdersProvider>');
  return ctx;
}
