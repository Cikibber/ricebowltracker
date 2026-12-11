// Firestore operations for orders. Pure inputs in, Firestore writes out, so the
// same functions run in the app and in the emulator integration tests.
import {
  collection,
  doc,
  getAggregateFromServer,
  increment,
  query,
  runTransaction,
  serverTimestamp,
  sum,
  count,
  where,
  writeBatch,
  Timestamp,
  type DocumentData,
  type Firestore,
  type WriteBatch,
} from 'firebase/firestore';
import {
  COLLECTIONS,
  ORDER_STATUS,
  ORDER_STATUS_LIST,
  PAYMENT_STATUS,
  buildPublicLookupFields,
  canTransition,
  dayKey,
  formatOrderId,
  generateLookupCode,
  lookupKey,
  normalizePhone,
  orderSource,
  priceItems,
  type MenuPriceInfo,
  type OrderSource,
  type OrderStatus,
  type PaymentStatus,
} from '../shared';
import { trackerOrderSchema, type TrackerOrderInput } from './orderForm';

export interface OrderItem {
  menuItemId: string;
  name: string;
  qty: number;
  price: number;
}

export interface Order {
  id: string;
  orderId: string;
  source: OrderSource;
  userId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  items: OrderItem[];
  subtotal: number;
  adjustment: number;
  adjustmentNote: string;
  totalAmount: number;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  spiceLevel: string;
  deliveryNotes: string;
  orderType: string;
  arrived: boolean;
  stockUse: Record<string, number>;
  lookupKey: string | null;
  createdAt: Date;
  paidAt: Date | null;
}

const BATCH_ORDER_LIMIT = 150; // 3 writes per order (order, event, lookup) < 500

const num = (v: unknown, fallback = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);

function toDate(v: unknown): Date | null {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  if (v instanceof Timestamp) return v.toDate();
  if (v && typeof (v as { toDate?: unknown }).toDate === 'function') return (v as Timestamp).toDate();
  return null;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

/** Firestore document to a fully defaulted Order (legacy docs included). */
export function normalizeOrder(id: string, d: DocumentData): Order {
  const items: OrderItem[] = Array.isArray(d.items)
    ? d.items.map((i: DocumentData) => ({
        menuItemId: str(i?.menuItemId),
        name: str(i?.name, 'Item'),
        qty: num(i?.qty, 1),
        price: num(i?.price),
      }))
    : [];
  const totalAmount = num(d.totalAmount);
  const orderId = str(d.orderId, id);
  return {
    id,
    orderId,
    source: orderSource({ orderId, source: d.source }),
    userId: str(d.userId),
    customerName: str(d.customerName, 'Pelanggan'),
    customerPhone: str(d.customerPhone),
    customerEmail: str(d.customerEmail),
    items,
    subtotal: num(d.subtotal, totalAmount),
    adjustment: num(d.adjustment),
    adjustmentNote: str(d.adjustmentNote),
    totalAmount,
    paymentStatus: oneOf(d.paymentStatus, Object.values(PAYMENT_STATUS), PAYMENT_STATUS.UNPAID),
    orderStatus: oneOf(d.orderStatus, ORDER_STATUS_LIST, ORDER_STATUS.PENDING),
    spiceLevel: str(d.spiceLevel, 'Normal'),
    deliveryNotes: str(d.deliveryNotes),
    orderType: str(d.orderType),
    arrived: d.arrived === true,
    stockUse: d.stockUse && typeof d.stockUse === 'object' ? (d.stockUse as Record<string, number>) : {},
    lookupKey: typeof d.lookupKey === 'string' ? d.lookupKey : null,
    createdAt: toDate(d.createdAt) ?? new Date(0),
    paidAt: toDate(d.paidAt),
  };
}

export interface CreatedOrder {
  id: string;
  orderId: string;
  lookupCode: string;
}

/** Admin-entered order (WhatsApp/DM). Priced from the menu; numbered per Jakarta day. */
export async function createTrackerOrder(
  db: Firestore,
  rawInput: TrackerOrderInput,
  menu: Readonly<Record<string, MenuPriceInfo>>,
  now: Date = new Date(),
): Promise<CreatedOrder> {
  const input = trackerOrderSchema.parse(rawInput);
  const priced = priceItems(input.items, menu);
  const totalAmount = priced.subtotal + input.adjustment;
  if (totalAmount <= 0) throw new Error('Total harus lebih dari 0.');

  const counterRef = doc(db, COLLECTIONS.ORDER_COUNTERS, dayKey(now));
  const orderRef = doc(collection(db, COLLECTIONS.ORDERS));
  const lookupCode = generateLookupCode();
  const customerName = input.customerName.trim();
  const paymentStatus = input.paymentStatus as PaymentStatus;
  const orderStatus = input.orderStatus as OrderStatus;

  return runTransaction(db, async (tx) => {
    const counter = await tx.get(counterRef);
    const seq = num(counter.data()?.seq) + 1;
    const orderId = formatOrderId(now, seq);
    const key = lookupKey(orderId, lookupCode);
    tx.set(counterRef, { seq, updatedAt: serverTimestamp() }, { merge: true });
    tx.set(orderRef, {
      orderId,
      source: 'tracker',
      userId: '',
      customerName,
      customerNameLower: customerName.toLowerCase(),
      customerPhone: normalizePhone(input.customerPhone),
      items: priced.items,
      subtotal: priced.subtotal,
      adjustment: input.adjustment,
      adjustmentNote: input.adjustmentNote,
      totalAmount,
      paymentStatus,
      orderStatus,
      spiceLevel: input.spiceLevel,
      deliveryNotes: input.deliveryNotes,
      lookupKey: key,
      paidAt: paymentStatus === PAYMENT_STATUS.PAID ? serverTimestamp() : null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    tx.set(doc(db, COLLECTIONS.PUBLIC_LOOKUPS, key), {
      ...buildPublicLookupFields({
        orderId, customerName, items: priced.items, totalAmount, paymentStatus, orderStatus,
        spiceLevel: input.spiceLevel,
      }),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: orderRef.id, orderId, lookupCode };
  });
}

type Change = Partial<Pick<Order, 'paymentStatus' | 'orderStatus'>>;

/** Order update + audit event + public lookup sync, added to one batch. */
function stageChange(batch: WriteBatch, db: Firestore, order: Order, change: Change, actor: string): void {
  const orderRef = doc(db, COLLECTIONS.ORDERS, order.id);
  const update: DocumentData = { ...change, updatedAt: serverTimestamp() };
  if (change.paymentStatus) update.paidAt = change.paymentStatus === PAYMENT_STATUS.PAID ? serverTimestamp() : null;
  batch.update(orderRef, update);

  const event = change.paymentStatus
    ? { type: 'payment', from: order.paymentStatus, to: change.paymentStatus }
    : { type: 'status', from: order.orderStatus, to: change.orderStatus };
  batch.set(doc(collection(orderRef, COLLECTIONS.ORDER_EVENTS)), { ...event, actor, at: serverTimestamp() });

  if (order.source === 'tracker' && order.lookupKey) {
    batch.set(
      doc(db, COLLECTIONS.PUBLIC_LOOKUPS, order.lookupKey),
      { ...buildPublicLookupFields({ ...order, ...change }), updatedAt: serverTimestamp() },
      { merge: true },
    );
  }
}

export async function setPaymentStatus(db: Firestore, order: Order, to: PaymentStatus, actor: string): Promise<void> {
  if (order.paymentStatus === to) return;
  if (order.orderStatus === ORDER_STATUS.CANCELLED) {
    throw new Error('Pesanan dibatalkan tidak bisa diubah pembayarannya.');
  }
  const batch = writeBatch(db);
  stageChange(batch, db, order, { paymentStatus: to }, actor);
  await batch.commit();
}

export async function setOrderStatus(db: Firestore, order: Order, to: OrderStatus, actor: string): Promise<void> {
  if (!canTransition(order.orderStatus, to)) {
    throw new Error(`Status ${order.orderStatus} tidak bisa diubah ke ${to}.`);
  }
  const batch = writeBatch(db);
  stageChange(batch, db, order, { orderStatus: to }, actor);
  // A cancelled DonburiX order gives its reserved portions back.
  if (to === ORDER_STATUS.CANCELLED && order.source === 'donburix') {
    for (const [ingredientId, portions] of Object.entries(order.stockUse)) {
      if (portions > 0) batch.update(doc(db, COLLECTIONS.INGREDIENTS, ingredientId), { stock: increment(portions) });
    }
  }
  await batch.commit();
}

/** Bulk "mark paid" for the given view; skips paid and cancelled orders. Returns how many changed. */
/** An order that can still be marked paid: unpaid and not cancelled. */
export function isCollectible(o: Order): boolean {
  return o.paymentStatus === PAYMENT_STATUS.UNPAID && o.orderStatus !== ORDER_STATUS.CANCELLED;
}

export async function markOrdersPaid(db: Firestore, orders: readonly Order[], actor: string): Promise<number> {
  const targets = orders.filter(isCollectible);
  for (let i = 0; i < targets.length; i += BATCH_ORDER_LIMIT) {
    const batch = writeBatch(db);
    targets
      .slice(i, i + BATCH_ORDER_LIMIT)
      .forEach((o) => stageChange(batch, db, o, { paymentStatus: PAYMENT_STATUS.PAID }, actor));
    await batch.commit();
  }
  return targets.length;
}

const OPEN_STATUSES = ORDER_STATUS_LIST.filter((s) => s !== ORDER_STATUS.CANCELLED);

export interface Receivables {
  count: number;
  amount: number;
}

/** All-time money owed: unpaid, non-cancelled orders. One aggregate read. */
export async function fetchReceivables(db: Firestore): Promise<Receivables> {
  const snap = await getAggregateFromServer(
    query(
      collection(db, COLLECTIONS.ORDERS),
      where('paymentStatus', '==', PAYMENT_STATUS.UNPAID),
      where('orderStatus', 'in', OPEN_STATUSES),
    ),
    { count: count(), amount: sum('totalAmount') },
  );
  return { count: snap.data().count, amount: snap.data().amount ?? 0 };
}

export interface RangeSummary {
  orders: number;
  billed: number;
  collected: number;
  cancelled: number;
}

/** Sales for [start, end): billed excludes cancelled; collected is cash marked paid. */
export async function summarizeRange(db: Firestore, start: Date, end: Date): Promise<RangeSummary> {
  const orders = collection(db, COLLECTIONS.ORDERS);
  const inRange = [where('createdAt', '>=', start), where('createdAt', '<', end)];
  const spec = { n: count(), total: sum('totalAmount') };
  const [all, cancelled, paid] = await Promise.all([
    getAggregateFromServer(query(orders, ...inRange), spec),
    getAggregateFromServer(query(orders, where('orderStatus', '==', ORDER_STATUS.CANCELLED), ...inRange), spec),
    // Collected = paid and not later cancelled, matching the Today screen's totals.
    getAggregateFromServer(
      query(
        orders,
        where('paymentStatus', '==', PAYMENT_STATUS.PAID),
        where('orderStatus', 'in', OPEN_STATUSES),
        ...inRange,
      ),
      spec,
    ),
  ]);
  const c = cancelled.data();
  return {
    orders: all.data().n - c.n,
    billed: (all.data().total ?? 0) - (c.total ?? 0),
    collected: paid.data().total ?? 0,
    cancelled: c.n,
  };
}
