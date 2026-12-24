// Firestore operations for orders. Pure inputs in, Firestore writes out, so the
// same functions run in the app and in the emulator integration tests.
import {
  collection,
  doc,
  getAggregateFromServer,
  getDocs,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  sum,
  count,
  where,
  Timestamp,
  type DocumentData,
  type DocumentReference,
  type Firestore,
  type Transaction,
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
import { canEdit, editPriceBook, isCollectible } from './orderRules';
import { orderEditSchema, trackerOrderSchema, type OrderEditInput, type TrackerOrderInput } from './orderForm';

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

// DonburiX item names are written by the customer's phone and rules cannot bound them.
const MAX_ITEM_NAME = 500;

/** Firestore document to a fully defaulted Order (legacy docs included). */
export function normalizeOrder(id: string, d: DocumentData): Order {
  const items: OrderItem[] = Array.isArray(d.items)
    ? d.items.map((i: DocumentData) => ({
        menuItemId: str(i?.menuItemId),
        name: str(i?.name, 'Item').slice(0, MAX_ITEM_NAME),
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

/** Re-read inside the transaction: the screen may be stale (another device, or a customer cancelling). */
async function readOrder(tx: Transaction, db: Firestore, id: string): Promise<Order> {
  const snap = await tx.get(doc(db, COLLECTIONS.ORDERS, id));
  if (!snap.exists()) throw new Error('Pesanan tidak ditemukan.');
  return normalizeOrder(snap.id, snap.data());
}

function writeEvent(tx: Transaction, db: Firestore, orderId: string, event: DocumentData, actor: string): void {
  const ref = doc(collection(db, COLLECTIONS.ORDERS, orderId, COLLECTIONS.ORDER_EVENTS));
  tx.set(ref, { ...event, actor, at: serverTimestamp() });
}

function syncLookup(tx: Transaction, db: Firestore, order: Order): void {
  if (order.source !== 'tracker' || !order.lookupKey) return;
  tx.set(
    doc(db, COLLECTIONS.PUBLIC_LOOKUPS, order.lookupKey),
    { ...buildPublicLookupFields(order), updatedAt: serverTimestamp() },
    { merge: true },
  );
}

/** Order update + audit event + public lookup sync, all in the caller's transaction. */
function stageChange(tx: Transaction, db: Firestore, order: Order, change: Change, actor: string): void {
  const update: DocumentData = { ...change, updatedAt: serverTimestamp() };
  if (change.paymentStatus) update.paidAt = change.paymentStatus === PAYMENT_STATUS.PAID ? serverTimestamp() : null;
  tx.update(doc(db, COLLECTIONS.ORDERS, order.id), update);
  const event = change.paymentStatus
    ? { type: 'payment', from: order.paymentStatus, to: change.paymentStatus }
    : { type: 'status', from: order.orderStatus, to: change.orderStatus };
  writeEvent(tx, db, order.id, event, actor);
  syncLookup(tx, db, { ...order, ...change });
}

export async function setPaymentStatus(db: Firestore, target: Pick<Order, 'id'>, to: PaymentStatus, actor: string): Promise<void> {
  await runTransaction(db, async (tx) => {
    const order = await readOrder(tx, db, target.id);
    if (order.paymentStatus === to) return;
    if (order.orderStatus === ORDER_STATUS.CANCELLED) {
      throw new Error('Pesanan dibatalkan tidak bisa diubah pembayarannya.');
    }
    stageChange(tx, db, order, { paymentStatus: to }, actor);
  });
}

// Mirrors stockReservation() in firestore.rules. `stockUse` is written by the customer's
// phone and rules cannot loop over it, so anything outside these bounds is ignored.
const MAX_PORTIONS = 50;
const DEFAULT_MAX_STOCK = 500;
// Firestore rejects these ids outright, and one bad id would fail the whole cancel.
const INGREDIENT_ID = /^[^/]{1,128}$/;
const RESERVED_ID = /^(\.\.?|__.*__)$/;

interface StockReturn {
  ref: DocumentReference;
  stock: number;
}

/** Portions a cancelled DonburiX order gives back: known ingredients only, never above maxStock. */
async function readStockReturns(tx: Transaction, db: Firestore, order: Order): Promise<StockReturn[]> {
  const claims = Object.entries(order.stockUse).filter(
    ([id, n]) => INGREDIENT_ID.test(id) && !RESERVED_ID.test(id) && Number.isInteger(n) && n >= 1 && n <= MAX_PORTIONS,
  );
  const snaps = await Promise.all(claims.map(([id]) => tx.get(doc(db, COLLECTIONS.INGREDIENTS, id))));
  return snaps.flatMap((snap, i) => {
    const data = snap.data();
    if (!data) return [];
    const stock = num(data.stock);
    const ceiling = Math.max(stock, num(data.maxStock, DEFAULT_MAX_STOCK));
    return [{ ref: snap.ref, stock: Math.min(ceiling, stock + claims[i]![1]) }];
  });
}

export async function setOrderStatus(db: Firestore, target: Pick<Order, 'id'>, to: OrderStatus, actor: string): Promise<void> {
  await runTransaction(db, async (tx) => {
    const order = await readOrder(tx, db, target.id);
    if (!canTransition(order.orderStatus, to, order.source)) {
      throw new Error(`Status ${order.orderStatus} tidak bisa diubah ke ${to}.`);
    }
    const isReleasingStock = to === ORDER_STATUS.CANCELLED && order.source === 'donburix';
    const returns = isReleasingStock ? await readStockReturns(tx, db, order) : [];
    stageChange(tx, db, order, { orderStatus: to }, actor);
    returns.forEach(({ ref, stock }) => tx.update(ref, { stock }));
  });
}

/** Correct a tracker order. Returns the saved fields so one-shot (older) rows can be patched. */
export async function updateTrackerOrder(
  db: Firestore,
  target: Pick<Order, 'id'>,
  rawInput: OrderEditInput,
  menu: Readonly<Record<string, MenuPriceInfo>>,
  actor: string,
): Promise<Partial<Order>> {
  const input = orderEditSchema.parse(rawInput);
  return runTransaction(db, async (tx) => {
    const order = await readOrder(tx, db, target.id);
    if (!canEdit(order)) throw new Error('Pesanan ini tidak bisa diedit.');
    const { items, subtotal } = priceItems(input.items, editPriceBook(order, menu));
    const totalAmount = subtotal + input.adjustment;
    if (totalAmount <= 0) throw new Error('Total harus lebih dari 0.');
    // The money already received was for the old total: make the owner settle that first.
    if (order.paymentStatus === PAYMENT_STATUS.PAID && totalAmount !== order.totalAmount) {
      throw new Error('Pesanan sudah lunas. Tandai belum dibayar (Mark unpaid) sebelum mengubah total.');
    }
    const saved = {
      customerName: input.customerName,
      customerPhone: normalizePhone(input.customerPhone),
      items,
      subtotal,
      adjustment: input.adjustment,
      adjustmentNote: input.adjustmentNote,
      totalAmount,
      spiceLevel: input.spiceLevel,
      deliveryNotes: input.deliveryNotes,
    };
    tx.update(doc(db, COLLECTIONS.ORDERS, order.id), {
      ...saved,
      customerNameLower: saved.customerName.toLowerCase(),
      updatedAt: serverTimestamp(),
    });
    writeEvent(tx, db, order.id, { type: 'edit', from: order.totalAmount, to: totalAmount }, actor);
    syncLookup(tx, db, { ...order, ...saved });
    return saved;
  });
}

const BULK_CONCURRENCY = 10;

export interface BulkResult {
  paidIds: string[];
  failed: number;
}

/** Bulk "mark paid"; each order is its own transaction, so one failure never blocks the rest. */
export async function markOrdersPaid(db: Firestore, orders: readonly Order[], actor: string): Promise<BulkResult> {
  const targets = orders.filter(isCollectible);
  const paidIds: string[] = [];
  for (let i = 0; i < targets.length; i += BULK_CONCURRENCY) {
    const chunk = targets.slice(i, i + BULK_CONCURRENCY);
    const results = await Promise.allSettled(chunk.map((o) => setPaymentStatus(db, o, PAYMENT_STATUS.PAID, actor)));
    paidIds.push(...chunk.filter((_, n) => results[n]?.status === 'fulfilled').map((o) => o.id));
  }
  return { paidIds, failed: targets.length - paidIds.length };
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
  /** Money marked paid in the range, whenever the order was placed. */
  received: number;
  cancelled: number;
}

/**
 * Sales for [start, end). `billed` and `collected` follow the order date; `received`
 * follows the payment date, so it is the one to match against the bank and cash box.
 * Every query needs its index in firestore.indexes.json, including `totalAmount`:
 * the emulator does not check that, production does.
 */
export async function summarizeRange(db: Firestore, start: Date, end: Date): Promise<RangeSummary> {
  const orders = collection(db, COLLECTIONS.ORDERS);
  const inRange = [where('createdAt', '>=', start), where('createdAt', '<', end)];
  const spec = { n: count(), total: sum('totalAmount') };
  const [all, cancelled, paid, received] = await Promise.all([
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
    getAggregateFromServer(
      query(orders, where('orderStatus', 'in', OPEN_STATUSES), where('paidAt', '>=', start), where('paidAt', '<', end)),
      spec,
    ),
  ]);
  const c = cancelled.data();
  return {
    orders: all.data().n - c.n,
    billed: (all.data().total ?? 0) - (c.total ?? 0),
    collected: paid.data().total ?? 0,
    received: received.data().total ?? 0,
    cancelled: c.n,
  };
}

/** Every unpaid, non-cancelled order of any age: the list behind the "Owed" figure. */
export async function fetchUnpaidOrders(db: Firestore): Promise<Order[]> {
  const snap = await getDocs(
    query(
      collection(db, COLLECTIONS.ORDERS),
      where('paymentStatus', '==', PAYMENT_STATUS.UNPAID),
      where('orderStatus', 'in', OPEN_STATUSES),
    ),
  );
  return snap.docs.map((d) => normalizeOrder(d.id, d.data()));
}

// ponytail: reads every order in the range (one read each). At a few hundred orders a
// month that is far below the daily quota; store monthly rollups if it stops being so.
export async function fetchOrdersBetween(db: Firestore, start: Date, end: Date): Promise<Order[]> {
  const snap = await getDocs(
    query(
      collection(db, COLLECTIONS.ORDERS),
      where('createdAt', '>=', start),
      where('createdAt', '<', end),
      orderBy('createdAt', 'desc'),
    ),
  );
  return snap.docs.map((d) => normalizeOrder(d.id, d.data()));
}
