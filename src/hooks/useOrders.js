import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  collection, onSnapshot, query, writeBatch, limit,
  doc, serverTimestamp, getDocs, runTransaction,
  where, orderBy, startAfter,
} from 'firebase/firestore';
import { db } from '../firebase';
import { normalizeOrder, generateOrderId, countsAsRevenue } from '../data/utils';
import dayjs from 'dayjs';

const LIVE_WINDOW_DAYS = 30;
const HISTORY_PAGE_SIZE = 100;

function liveWindowStart() {
  return dayjs().subtract(LIVE_WINDOW_DAYS, 'day').startOf('day').toDate();
}

// Safe subset mirrored to the public lookup collection (no admin notes).
function toPublicLookup(orderId, data) {
  return {
    orderId,
    customerName: data.customerName ?? 'Unknown Customer',
    items: data.items ?? [],
    totalAmount: data.totalAmount ?? 0,
    paymentStatus: data.paymentStatus ?? 'Unpaid',
    orderStatus: data.orderStatus ?? 'Pending',
    spiceLevel: data.spiceLevel ?? 'Normal',
    createdAt: data.createdAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function useOrders(initialAllTime = false) {
  const [allTime, setAllTime] = useState(initialAllTime);
  const [liveOrders, setLiveOrders] = useState([]);
  const [historyOrders, setHistoryOrders] = useState([]);
  const [historyExhausted, setHistoryExhausted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState(null);
  // Firestore page cursor for on-demand history (ref: mutable, never triggers render)
  const historyCursorRef = useRef(null);

  const updateAllTime = useCallback((val) => {
    setError(null);
    if (!val) {
      // Back to fast mode: drop paged history, keep the cheap live window.
      setHistoryOrders([]);
      setHistoryExhausted(false);
      historyCursorRef.current = null;
    } else {
      setHistoryExhausted(false);
    }
    setLoading(true);
    setAllTime(val);
  }, []);

  // Live window stays at 30 days in both modes by design.
  // Older pages load on demand via loadOlderOrders (accounting use).
  useEffect(() => {
    const ordersQuery = query(
      collection(db, 'orders'),
      where('createdAt', '>=', liveWindowStart()),
      orderBy('createdAt', 'desc')
    );
    const unsubscribe = onSnapshot(ordersQuery, (snapshot) => {
      const items = snapshot.docs.map((docSnap) =>
        normalizeOrder({ id: docSnap.id, ...docSnap.data() })
      );
      // Already sorted by Firestore (createdAt desc), no client-side sort needed
      setLiveOrders(items);
      setLoading(false);
      setError(null);
    }, (err) => {
      setError(err);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // ───────────────────────────────────────
  // HISTORY: Load older pages on demand (all-time / accounting mode)
  // ───────────────────────────────────────
  const loadOlderOrders = useCallback(async () => {
    if (historyLoading || historyExhausted) return 0;
    setHistoryLoading(true);
    try {
      const ordersRef = collection(db, 'orders');
      const constraints = [
        where('createdAt', '<', liveWindowStart()),
        orderBy('createdAt', 'desc'),
      ];
      if (historyCursorRef.current) constraints.push(startAfter(historyCursorRef.current));
      constraints.push(limit(HISTORY_PAGE_SIZE));
      const snap = await getDocs(query(ordersRef, ...constraints));
      if (snap.empty) {
        setHistoryExhausted(true);
        return 0;
      }
      historyCursorRef.current = snap.docs[snap.docs.length - 1];
      if (snap.size < HISTORY_PAGE_SIZE) setHistoryExhausted(true);
      const items = snap.docs.map((d) => normalizeOrder({ id: d.id, ...d.data() }));
      setHistoryOrders((prev) => {
        const seen = new Set(prev.map((o) => o.id));
        return [...prev, ...items.filter((o) => !seen.has(o.id))];
      });
      return snap.size;
    } finally {
      setHistoryLoading(false);
    }
  }, [historyLoading, historyExhausted]);

  // Merged view: live window + explicitly loaded history pages.
  const orders = useMemo(() => {
    if (historyOrders.length === 0) return liveOrders;
    const liveIds = new Set(liveOrders.map((o) => o.id));
    return [...liveOrders, ...historyOrders.filter((o) => !liveIds.has(o.id))];
  }, [liveOrders, historyOrders]);

  // ───────────────────────────────────────
  // WRITE: Add a new order (atomic daily sequence via transaction)
  // ───────────────────────────────────────
  const addOrder = async (orderData) => {
    const customerName = (orderData.customerName ?? 'Unknown Customer').trim() || 'Unknown Customer';
    const items = Array.isArray(orderData.items)
      ? orderData.items.map((item) => ({
          menuItemId: item.menuItemId ?? '',
          name: item.name ?? 'Unknown Item',
          qty: item.qty ?? 1,
          price: item.price ?? 0,
        }))
      : [];
    const dayKey = dayjs().format('YYYY-MM-DD');
    const counterRef = doc(db, 'orderCounters', dayKey);
    const newOrderRef = doc(collection(db, 'orders'));

    return runTransaction(db, async (tx) => {
      const cSnap = await tx.get(counterRef);
      const nextSeq = (cSnap.exists() ? (cSnap.data().seq || 0) : 0) + 1;
      const orderId = generateOrderId(dayjs(), nextSeq);
      const payload = {
        orderId,
        customerName,
        customerNameLower: customerName.toLowerCase(),
        items,
        totalAmount: orderData.totalAmount ?? 0,
        paymentStatus: orderData.paymentStatus ?? 'Unpaid',
        orderStatus: orderData.orderStatus ?? 'Pending',
        userId: orderData.userId ?? '',
        spiceLevel: orderData.spiceLevel ?? 'Normal',
        deliveryNotes: orderData.deliveryNotes ?? '',
        discountCode: orderData.discountCode ?? null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      tx.set(counterRef, { seq: nextSeq, updatedAt: serverTimestamp() }, { merge: true });
      tx.set(newOrderRef, payload);
      tx.set(doc(db, 'publicOrderLookups', orderId), toPublicLookup(orderId, payload));
      return { id: newOrderRef.id, orderId };
    });
  };

  // ───────────────────────────────────────
  // WRITE: Toggle payment status (keeps public lookup in sync)
  // ───────────────────────────────────────
  const togglePaymentStatus = async (order) => {
    const newStatus = order.paymentStatus === 'Paid' ? 'Unpaid' : 'Paid';
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      paymentStatus: newStatus,
      updatedAt: serverTimestamp(),
    });
    if (order.orderId) {
      // set+merge self-heals lookups missing for pre-migration orders
      batch.set(doc(db, 'publicOrderLookups', order.orderId), {
        ...toPublicLookup(order.orderId, { ...order, paymentStatus: newStatus }),
      }, { merge: true });
    }
    await batch.commit();
  };

  // ───────────────────────────────────────
  // WRITE: Update order status (keeps public lookup in sync)
  // ───────────────────────────────────────
  const updateOrderStatus = async (order, newStatus) => {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      orderStatus: newStatus,
      updatedAt: serverTimestamp(),
    });
    if (order.orderId) {
      batch.set(doc(db, 'publicOrderLookups', order.orderId), {
        ...toPublicLookup(order.orderId, { ...order, orderStatus: newStatus }),
      }, { merge: true });
    }
    await batch.commit();
  };

  // ───────────────────────────────────────
  // WRITE: Mark given orders as Paid (chunked batches, lookup sync)
  // Defaults to the currently loaded set; pass filteredOrders to match the view.
  // ───────────────────────────────────────
  const markAllAsPaid = async (targets = orders) => {
    const unpaid = targets.filter((o) => o.paymentStatus === 'Unpaid' && countsAsRevenue(o));
    if (unpaid.length === 0) return 0;
    const CHUNK = 250; // 2 writes per order — stay under the 500-write batch limit
    for (let i = 0; i < unpaid.length; i += CHUNK) {
      const batch = writeBatch(db);
      unpaid.slice(i, i + CHUNK).forEach((order) => {
        batch.update(doc(db, 'orders', order.id), {
          paymentStatus: 'Paid',
          updatedAt: serverTimestamp(),
        });
        if (order.orderId) {
          batch.set(doc(db, 'publicOrderLookups', order.orderId), {
            ...toPublicLookup(order.orderId, { ...order, paymentStatus: 'Paid' }),
          }, { merge: true });
        }
      });
      await batch.commit();
    }
    return unpaid.length;
  };

  // ───────────────────────────────────────
  // WRITE: Delete a single order (+ its public lookup)
  // ───────────────────────────────────────
  const deleteOrder = async (order) => {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'orders', order.id));
    if (order.orderId) batch.delete(doc(db, 'publicOrderLookups', order.orderId));
    await batch.commit();
  };

  // ───────────────────────────────────────
  // MAINTENANCE: Backfill public lookups + lowercase name field
  // Run once for pre-migration orders so old receipts stay searchable.
  // ───────────────────────────────────────
  const backfillPublicLookups = async (source = orders) => {
    const withId = source.filter((o) => o.orderId);
    if (withId.length === 0) return 0;
    const CHUNK = 250; // 2 writes per order
    for (let i = 0; i < withId.length; i += CHUNK) {
      const batch = writeBatch(db);
      withId.slice(i, i + CHUNK).forEach((order) => {
        batch.set(
          doc(db, 'publicOrderLookups', order.orderId),
          toPublicLookup(order.orderId, order),
          { merge: true }
        );
        batch.update(doc(db, 'orders', order.id), {
          customerNameLower: (order.customerName || '').toLowerCase(),
        });
      });
      await batch.commit();
    }
    return withId.length;
  };

  // ───────────────────────────────────────
  // COMPUTED: Aggregated stats (scoped to the loaded set)
  // ───────────────────────────────────────
  const stats = useMemo(() => {
    const now = dayjs();
    const startOfToday = now.startOf('day');
    const startOfWeek = now.startOf('week');
    const sales = orders.filter(countsAsRevenue);

    const todayOrders = sales.filter((o) => {
      const d = dayjs(o.createdAt);
      return d.isAfter(startOfToday) || d.isSame(startOfToday);
    });

    const weekOrders = sales.filter((o) => {
      const d = dayjs(o.createdAt);
      return d.isAfter(startOfWeek) || d.isSame(startOfWeek);
    });

    return {
      todayOrderCount: todayOrders.length,
      todayRevenue: todayOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0),
      weekOrderCount: weekOrders.length,
      weekRevenue: weekOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0),
      unpaidCount: sales.filter((o) => o.paymentStatus === 'Unpaid').length,
      paidCount: sales.filter((o) => o.paymentStatus === 'Paid').length,
      loadedTotal: orders.length,
      historyCount: historyOrders.length,
      windowLabel: allTime
        ? (historyOrders.length > 0 ? `30d live + ${historyOrders.length} history` : 'last 30 days (history available)')
        : 'last 30 days',
    };
  }, [orders, historyOrders.length, allTime]);

  return {
    orders,
    loading,
    historyLoading,
    historyExhausted,
    error,
    stats,
    allTime,
    setAllTime: updateAllTime,
    loadOlderOrders,
    backfillPublicLookups,
    addOrder,
    deleteOrder,
    togglePaymentStatus,
    updateOrderStatus,
    markAllAsPaid,
  };
}
