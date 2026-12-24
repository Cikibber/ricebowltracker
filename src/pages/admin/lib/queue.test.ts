import { describe, expect, it } from 'vitest';
import { makeOrder } from './fixtures';
import { dayTotals, groupQueue, nextStatus, todaysOrders, receivedToday, unfinishedEarlier } from './queue';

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
  it('bills every order that was not cancelled', () => {
    const orders = [
      makeOrder({ totalAmount: 10000, paymentStatus: 'Paid' }),
      makeOrder({ totalAmount: 20000 }),
      makeOrder({ totalAmount: 99000, orderStatus: 'Cancelled', paymentStatus: 'Paid' }),
    ];
    expect(dayTotals(orders)).toEqual({ billed: 30000, count: 2 });
  });
});

describe('across midnight', () => {
  const NOW = new Date('2026-12-11T05:00:00Z'); // 12:00 WIB
  const YESTERDAY = new Date('2026-12-10T12:00:00Z');

  it('keeps yesterday\'s open orders in sight, oldest first, without finished ones', () => {
    const older = makeOrder({ id: 'older', createdAt: new Date('2026-12-09T12:00:00Z') });
    const ready = makeOrder({ id: 'ready', orderStatus: 'Ready', createdAt: YESTERDAY });
    const done = makeOrder({ id: 'done', orderStatus: 'Delivered', createdAt: YESTERDAY });
    const today = makeOrder({ id: 'today', createdAt: NOW });
    expect(unfinishedEarlier([today, done, ready, older], NOW).map((o) => o.id)).toEqual(['older', 'ready']);
  });

  it('counts money by the day it was paid, not the day it was ordered', () => {
    const paid = { paymentStatus: 'Paid', totalAmount: 1000 } as const;
    const orders = [
      makeOrder({ ...paid, createdAt: YESTERDAY, paidAt: NOW }),
      makeOrder({ ...paid, createdAt: NOW, paidAt: YESTERDAY }),
      makeOrder({ ...paid, createdAt: NOW, paidAt: null }),
      makeOrder({ ...paid, createdAt: NOW, paidAt: NOW, orderStatus: 'Cancelled' }),
    ];
    expect(receivedToday(orders, NOW)).toBe(1000);
  });
});
