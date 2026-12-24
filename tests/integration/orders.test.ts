// Integration tests for src/lib/orders.ts against the Firestore emulator,
// running as the allowlisted admin so the real rules apply.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, setDoc, type Firestore } from 'firebase/firestore';
import {
  createTrackerOrder,
  setPaymentStatus,
  setOrderStatus,
  markOrdersPaid,
  fetchReceivables,
  summarizeRange,
  updateTrackerOrder,
  fetchUnpaidOrders,
  fetchOrdersBetween,
  normalizeOrder,
} from '../../src/lib/orders';

let env: RulesTestEnvironment;
let db: Firestore;

const MENU = {
  ricebowl: { name: 'Ricebowl', price: 15000, isAvailable: true },
  lunch: { name: 'Lunch Catering', price: 27000, isAvailable: true },
};
const NOW = new Date('2026-12-11T05:00:00Z'); // 12:00 WIB
const ACTOR = 'owner';

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-ricebowl',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});
afterAll(async () => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'admins/owner'), { role: 'owner' });
  });
  db = env.authenticatedContext(ACTOR).firestore() as unknown as Firestore;
});

const baseInput = {
  customerName: 'Budi Santoso',
  customerPhone: '0812-8283-6222',
  items: [{ menuItemId: 'ricebowl', qty: 2 }],
  adjustment: 0,
  adjustmentNote: '',
  paymentStatus: 'Unpaid' as const,
  orderStatus: 'Pending' as const,
  spiceLevel: 'Normal' as const,
  deliveryNotes: '',
};

const load = async (id: string) => normalizeOrder(id, (await getDoc(doc(db, 'orders', id))).data()!);

describe('createTrackerOrder', () => {
  it('prices from the menu, numbers the day sequentially, and writes a masked lookup', async () => {
    const a = await createTrackerOrder(db, baseInput, MENU, NOW);
    const b = await createTrackerOrder(db, { ...baseInput, items: [{ menuItemId: 'lunch', qty: 1 }] }, MENU, NOW);

    expect(a.orderId).toBe('RB-261211-001');
    expect(b.orderId).toBe('RB-261211-002');
    expect(a.lookupCode).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);

    const order = (await getDoc(doc(db, 'orders', a.id))).data()!;
    expect(order.totalAmount).toBe(30000);
    expect(order.subtotal).toBe(30000);
    expect(order.source).toBe('tracker');
    expect(order.customerPhone).toBe('6281282836222');
    expect(order.lookupKey).toBe(`RB-261211-001-${a.lookupCode}`);

    const lookup = (await getDoc(doc(db, 'publicOrderLookups', order.lookupKey))).data()!;
    expect(lookup.customerName).toBe('Budi S.');
    expect(JSON.stringify(lookup)).not.toMatch(/6281|Santoso/);
  });

  it('applies a signed adjustment (delivery fee / discount) and rejects a non-positive total', async () => {
    const r = await createTrackerOrder(db, { ...baseInput, adjustment: 5000, adjustmentNote: 'Ongkir' }, MENU, NOW);
    expect((await getDoc(doc(db, 'orders', r.id))).data()!.totalAmount).toBe(35000);
    await expect(createTrackerOrder(db, { ...baseInput, adjustment: -30000 }, MENU, NOW)).rejects.toThrow(/total/i);
  });

  it('rejects invalid input before writing anything', async () => {
    await expect(createTrackerOrder(db, { ...baseInput, customerName: ' ' }, MENU, NOW)).rejects.toThrow();
    await expect(
      createTrackerOrder(db, { ...baseInput, items: [{ menuItemId: 'ghost', qty: 1 }] }, MENU, NOW),
    ).rejects.toThrow(/tidak ditemukan/);
    expect((await getDocs(collection(db, 'orders'))).size).toBe(0);
  });
});

describe('status and payment changes', () => {
  it('marks paid with paidAt, syncs the lookup, and writes an audit event', async () => {
    const r = await createTrackerOrder(db, baseInput, MENU, NOW);
    const order = await load(r.id);

    await setPaymentStatus(db, order, 'Paid', ACTOR);

    const after = (await getDoc(doc(db, 'orders', r.id))).data()!;
    expect(after.paymentStatus).toBe('Paid');
    expect(after.paidAt).toBeTruthy();
    expect((await getDoc(doc(db, 'publicOrderLookups', order.lookupKey!))).data()!.paymentStatus).toBe('Paid');
    const events = await getDocs(collection(db, 'orders', r.id, 'events'));
    expect(events.docs.map((e) => e.data())).toEqual([
      expect.objectContaining({ type: 'payment', from: 'Unpaid', to: 'Paid', actor: ACTOR }),
    ]);
  });

  it('refuses to leave a terminal status and refuses to mark a cancelled order paid', async () => {
    const r = await createTrackerOrder(db, baseInput, MENU, NOW);
    await setOrderStatus(db, await load(r.id), 'Cancelled', ACTOR);
    const cancelled = await load(r.id);

    await expect(setOrderStatus(db, cancelled, 'Cooking', ACTOR)).rejects.toThrow();
    await expect(setPaymentStatus(db, cancelled, 'Paid', ACTOR)).rejects.toThrow();
  });

  it('reopens a mis-tapped Delivered and syncs the customer page', async () => {
    const r = await createTrackerOrder(db, baseInput, MENU, NOW);
    await setOrderStatus(db, await load(r.id), 'Delivered', ACTOR);
    await setOrderStatus(db, await load(r.id), 'Ready', ACTOR);
    const order = await load(r.id);
    expect(order.orderStatus).toBe('Ready');
    expect((await getDoc(doc(db, 'publicOrderLookups', order.lookupKey!))).data()!.orderStatus).toBe('Ready');
  });

  it('a stale screen cannot revive an order cancelled elsewhere', async () => {
    const r = await createTrackerOrder(db, baseInput, MENU, NOW);
    const stale = await load(r.id);
    await setOrderStatus(db, stale, 'Cancelled', ACTOR);
    await expect(setOrderStatus(db, stale, 'Cooking', ACTOR)).rejects.toThrow();
    expect(await markOrdersPaid(db, [stale], ACTOR)).toEqual({ paidIds: [], failed: 1 });
    expect((await load(r.id)).orderStatus).toBe('Cancelled');
  });

  it('updates DonburiX orders without writing a tracker lookup', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'orders/DX-20261211-001'), {
        orderId: 'DX-20261211-001', source: 'donburix', userId: 'alice', customerName: 'Alice',
        items: [{ menuItemId: 'donburix-bowl', name: 'Bowl', qty: 1, price: 20000 }],
        totalAmount: 20000, paymentStatus: 'Unpaid', orderStatus: 'Pending', createdAt: NOW,
      });
    });
    const dx = await load('DX-20261211-001');
    expect(dx.source).toBe('donburix');
    await setOrderStatus(db, dx, 'Cooking', ACTOR);
    expect((await load('DX-20261211-001')).orderStatus).toBe('Cooking');
    expect((await getDocs(collection(db, 'publicOrderLookups'))).size).toBe(0);
  });

  it('markOrdersPaid skips cancelled and already-paid orders', async () => {
    const ids: string[] = [];
    for (let i = 0; i < 3; i += 1) ids.push((await createTrackerOrder(db, baseInput, MENU, NOW)).id);
    await setOrderStatus(db, await load(ids[0]!), 'Cancelled', ACTOR);
    await setPaymentStatus(db, await load(ids[1]!), 'Paid', ACTOR);

    const result = await markOrdersPaid(db, await Promise.all(ids.map(load)), ACTOR);
    expect(result).toEqual({ paidIds: [ids[2]], failed: 0 });
    expect((await load(ids[0]!)).paymentStatus).toBe('Unpaid');
    expect((await load(ids[2]!)).paymentStatus).toBe('Paid');
  });
});

describe('cancelling a DonburiX order returns stock safely', () => {
  const ID = 'DX-20261211-009';
  const seed = (stockUse: Record<string, unknown>) =>
    env.withSecurityRulesDisabled(async (ctx) => {
      const raw = ctx.firestore();
      await setDoc(doc(raw, 'ingredients/rice'), { name: 'Nasi', stock: 10, maxStock: 12 });
      await setDoc(doc(raw, 'orders', ID), {
        orderId: ID, source: 'donburix', userId: 'alice', customerName: 'Alice', items: [],
        stockUse, totalAmount: 20000, paymentStatus: 'Unpaid', orderStatus: 'Pending', createdAt: NOW,
      });
    });
  const stock = async () => (await getDoc(doc(db, 'ingredients/rice'))).data()!.stock;

  it('gives back what was reserved', async () => {
    await seed({ rice: 1 });
    await setOrderStatus(db, await load(ID), 'Cancelled', ACTOR);
    expect(await stock()).toBe(11);
  });

  it('never exceeds maxStock', async () => {
    await seed({ rice: 50 });
    await setOrderStatus(db, await load(ID), 'Cancelled', ACTOR);
    expect(await stock()).toBe(12);
  });

  it('ignores forged portions and unknown ingredients instead of blocking the cancel', async () => {
    await seed({ rice: 999999, ghost: 1, 'a/b': 1, bad: 'x', '..': 1 });
    await setOrderStatus(db, await load(ID), 'Cancelled', ACTOR);
    expect((await load(ID)).orderStatus).toBe('Cancelled');
    expect(await stock()).toBe(10);
  });

  it('cannot be cancelled twice, or restored after its stock went back', async () => {
    await seed({ rice: 1 });
    const stale = await load(ID);
    await setOrderStatus(db, stale, 'Cancelled', ACTOR);
    await expect(setOrderStatus(db, stale, 'Cancelled', ACTOR)).rejects.toThrow();
    await expect(setOrderStatus(db, stale, 'Pending', ACTOR)).rejects.toThrow();
    expect(await stock()).toBe(11);
  });
});

describe('updateTrackerOrder', () => {
  const PRICIER = { ...MENU, ricebowl: { ...MENU.ricebowl, price: 20000 } };

  it('keeps the booked price, adds new items at the menu price, and syncs lookup and audit', async () => {
    const r = await createTrackerOrder(db, baseInput, MENU, NOW); // 2 x 15000
    const saved = await updateTrackerOrder(
      db, r,
      { ...baseInput, customerName: 'Budi Hartono', items: [{ menuItemId: 'ricebowl', qty: 3 }, { menuItemId: 'lunch', qty: 1 }], adjustment: 5000 },
      PRICIER, ACTOR,
    );
    expect(saved.totalAmount).toBe(3 * 15000 + 27000 + 5000);
    const order = await load(r.id);
    expect(order).toMatchObject({ customerName: 'Budi Hartono', totalAmount: 77000, orderId: r.orderId, orderStatus: 'Pending' });
    const lookup = (await getDoc(doc(db, 'publicOrderLookups', order.lookupKey!))).data()!;
    expect(lookup).toMatchObject({ customerName: 'Budi H.', totalAmount: 77000 });
    const events = await getDocs(collection(db, 'orders', r.id, 'events'));
    expect(events.docs[0]!.data()).toMatchObject({ type: 'edit', from: 30000, to: 77000, actor: ACTOR });
  });

  it('protects money already received, but still allows fixing the name', async () => {
    const r = await createTrackerOrder(db, { ...baseInput, paymentStatus: 'Paid' }, MENU, NOW);
    await expect(updateTrackerOrder(db, r, { ...baseInput, adjustment: 1000 }, MENU, ACTOR)).rejects.toThrow(/lunas/);
    await updateTrackerOrder(db, r, { ...baseInput, customerName: 'Ani' }, MENU, ACTOR);
    expect(await load(r.id)).toMatchObject({ customerName: 'Ani', totalAmount: 30000, paymentStatus: 'Paid' });
  });

  it('refuses a cancelled order', async () => {
    const r = await createTrackerOrder(db, baseInput, MENU, NOW);
    await setOrderStatus(db, r, 'Cancelled', ACTOR);
    await expect(updateTrackerOrder(db, r, baseInput, MENU, ACTOR)).rejects.toThrow();
  });
});

describe('older orders', () => {
  it('finds unpaid debts of any age and orders in a range', async () => {
    const old = new Date('2026-01-05T05:00:00Z');
    await env.withSecurityRulesDisabled(async (ctx) => {
      const base = { orderId: 'RB-0105-001', totalAmount: 5000, orderStatus: 'Delivered', createdAt: old };
      await setDoc(doc(ctx.firestore(), 'orders/debt'), { ...base, paymentStatus: 'Unpaid' });
      await setDoc(doc(ctx.firestore(), 'orders/paid'), { ...base, paymentStatus: 'Paid' });
      await setDoc(doc(ctx.firestore(), 'orders/void'), { ...base, paymentStatus: 'Unpaid', orderStatus: 'Cancelled' });
    });
    expect((await fetchUnpaidOrders(db)).map((o) => o.id)).toEqual(['debt']);
    const january = await fetchOrdersBetween(db, new Date('2026-01-01'), new Date('2026-02-01'));
    expect(january.map((o) => o.id).sort()).toEqual(['debt', 'paid', 'void']);
  });

  it('counts an old debt as received on the day it is paid', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'orders/debt'), {
        orderId: 'RB-0105-001', totalAmount: 5000, orderStatus: 'Delivered', paymentStatus: 'Unpaid', createdAt: new Date('2026-01-05'),
      });
    });
    await setPaymentStatus(db, { id: 'debt' }, 'Paid', ACTOR);
    const s = await summarizeRange(db, new Date(Date.now() - 60_000), new Date(Date.now() + 60_000));
    expect(s).toMatchObject({ orders: 0, collected: 0, received: 5000 });
  });
});

describe('aggregates', () => {
  it('receivables count unpaid, non-cancelled orders across all time', async () => {
    const a = await createTrackerOrder(db, baseInput, MENU, NOW); // 30000
    await createTrackerOrder(db, { ...baseInput, items: [{ menuItemId: 'lunch', qty: 1 }] }, MENU, NOW); // 27000
    const c = await createTrackerOrder(db, baseInput, MENU, NOW);
    await setOrderStatus(db, await load(c.id), 'Cancelled', ACTOR);
    await setPaymentStatus(db, await load(a.id), 'Paid', ACTOR);

    expect(await fetchReceivables(db)).toEqual({ count: 1, amount: 27000 });
  });

  it('summarizeRange splits billed vs collected and excludes cancelled', async () => {
    const a = await createTrackerOrder(db, baseInput, MENU, NOW); // 30000 paid
    await createTrackerOrder(db, { ...baseInput, items: [{ menuItemId: 'lunch', qty: 1 }] }, MENU, NOW); // 27000 unpaid
    const c = await createTrackerOrder(db, baseInput, MENU, NOW); // cancelled
    await setPaymentStatus(db, await load(a.id), 'Paid', ACTOR);
    await setOrderStatus(db, await load(c.id), 'Cancelled', ACTOR);

    // createdAt is a server timestamp, so the range must cover "now"
    // paid, then cancelled: must not count as collected
    const d = await createTrackerOrder(db, baseInput, MENU, NOW);
    await setPaymentStatus(db, await load(d.id), 'Paid', ACTOR);
    await setOrderStatus(db, await load(d.id), 'Cancelled', ACTOR);

    const s = await summarizeRange(db, new Date(Date.now() - 60_000), new Date(Date.now() + 60_000));
    expect(s).toEqual({ orders: 2, billed: 57000, collected: 30000, received: 30000, cancelled: 2 });
  });
});

describe('normalizeOrder', () => {
  it('trims an oversized item name from a customer device', () => {
    const o = normalizeOrder('x', { items: [{ name: 'x'.repeat(900_000), qty: 1, price: 1 }] });
    expect(o.items[0]!.name).toHaveLength(500);
  });

  it('fills safe defaults for legacy documents', () => {
    const o = normalizeOrder('x', { customerName: 'Ani', items: [{ name: 'Ricebowl' }], createdAt: 'bad' });
    expect(o).toMatchObject({
      id: 'x', orderId: 'x', source: 'tracker', paymentStatus: 'Unpaid', orderStatus: 'Pending',
      items: [{ menuItemId: '', name: 'Ricebowl', qty: 1, price: 0 }], totalAmount: 0,
    });
    expect(o.createdAt).toBeInstanceOf(Date);
    expect(Number.isNaN(o.createdAt.getTime())).toBe(false);
  });

  it('maps unknown status values onto the shared set', () => {
    expect(normalizeOrder('x', { orderStatus: 'Weird' }).orderStatus).toBe('Pending');
    expect(normalizeOrder('x', { paymentStatus: 'paid' }).paymentStatus).toBe('Unpaid');
  });
});
