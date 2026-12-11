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

    const count = await markOrdersPaid(db, await Promise.all(ids.map(load)), ACTOR);
    expect(count).toBe(1);
    expect((await load(ids[0]!)).paymentStatus).toBe('Unpaid');
    expect((await load(ids[2]!)).paymentStatus).toBe('Paid');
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
    expect(s).toEqual({ orders: 2, billed: 57000, collected: 30000, cancelled: 2 });
  });
});

describe('normalizeOrder', () => {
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
