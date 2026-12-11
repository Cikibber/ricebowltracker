import { describe, expect, it } from 'vitest';
import { makeOrder } from './fixtures';
import { dayTotals, groupQueue, nextStatus, todaysOrders } from './queue';

const NOW = new Date('2026-12-11T10:00:00Z'); // 17:00 Jakarta

describe('todaysOrders', () => {
  it('keeps only orders created since Jakarta midnight', () => {
    const today = makeOrder({ id: 'a', createdAt: new Date('2026-12-10T17:30:00Z') }); // 00:30 WIB 11 Dec
    const yesterday = makeOrder({ id: 'b', createdAt: new Date('2026-12-10T16:30:00Z') }); // 23:30 WIB 10 Dec
    expect(todaysOrders([today, yesterday], NOW).map((o) => o.id)).toEqual(['a']);
  });
});

describe('groupQueue', () => {
  it('groups open orders oldest first and puts terminal ones in done (newest first)', () => {
    const t = (h: number) => new Date(`2026-12-11T0${h}:00:00Z`);
    const orders = [
      makeOrder({ id: 'p2', orderStatus: 'Pending', createdAt: t(5) }),
      makeOrder({ id: 'p1', orderStatus: 'Pending', createdAt: t(2) }),
      makeOrder({ id: 'c', orderStatus: 'Cooking', createdAt: t(3) }),
      makeOrder({ id: 'r', orderStatus: 'Ready', createdAt: t(3) }),
      makeOrder({ id: 'd', orderStatus: 'Delivered', createdAt: t(1) }),
      makeOrder({ id: 'x', orderStatus: 'Cancelled', createdAt: t(4) }),
    ];
    const g = groupQueue(orders);
    expect(g.Pending.map((o) => o.id)).toEqual(['p1', 'p2']);
    expect(g.Cooking.map((o) => o.id)).toEqual(['c']);
    expect(g.Ready.map((o) => o.id)).toEqual(['r']);
    expect(g.done.map((o) => o.id)).toEqual(['x', 'd']);
  });
});

describe('nextStatus', () => {
  it('advances along the kitchen line and stops at terminal states', () => {
    expect(nextStatus('Pending')).toBe('Cooking');
    expect(nextStatus('Cooking')).toBe('Ready');
    expect(nextStatus('Ready')).toBe('Delivered');
    expect(nextStatus('Delivered')).toBeNull();
    expect(nextStatus('Cancelled')).toBeNull();
  });
});

describe('dayTotals', () => {
  it('bills non-cancelled orders and collects paid ones', () => {
    const orders = [
      makeOrder({ totalAmount: 10000, paymentStatus: 'Paid' }),
      makeOrder({ totalAmount: 20000 }),
      makeOrder({ totalAmount: 99000, orderStatus: 'Cancelled', paymentStatus: 'Paid' }),
    ];
    expect(dayTotals(orders)).toEqual({ billed: 30000, collected: 10000, count: 2 });
  });
});
