import { describe, expect, it } from 'vitest';
import { makeOrder } from './fixtures';
import { dailySeries, productMix, rangeFor } from './reports';

const NOW = new Date('2026-12-11T10:00:00Z');

describe('productMix', () => {
  it('sums qty and revenue per item name, excluding cancelled, biggest revenue first', () => {
    const orders = [
      makeOrder({ items: [{ menuItemId: 'm1', name: 'Gyudon', qty: 2, price: 25000 }] }),
      makeOrder({
        items: [
          { menuItemId: 'm1', name: 'Gyudon', qty: 1, price: 25000 },
          { menuItemId: 'm2', name: 'Katsudon', qty: 3, price: 30000 },
        ],
      }),
      makeOrder({ orderStatus: 'Cancelled', items: [{ menuItemId: 'm2', name: 'Katsudon', qty: 9, price: 30000 }] }),
    ];
    expect(productMix(orders)).toEqual([
      { name: 'Katsudon', qty: 3, revenue: 90000 },
      { name: 'Gyudon', qty: 3, revenue: 75000 },
    ]);
  });
});

describe('dailySeries', () => {
  it('returns one bucket per Jakarta day, oldest first, ending today', () => {
    const orders = [
      makeOrder({ totalAmount: 10000, createdAt: new Date('2026-12-11T01:00:00Z') }),
      makeOrder({ totalAmount: 5000, createdAt: new Date('2026-12-10T18:00:00Z') }), // 01:00 WIB 11 Dec
      makeOrder({ totalAmount: 7000, createdAt: new Date('2026-12-09T05:00:00Z') }),
      makeOrder({ totalAmount: 9000, orderStatus: 'Cancelled', createdAt: new Date('2026-12-09T05:00:00Z') }),
    ];
    const s = dailySeries(orders, NOW, 3);
    expect(s).toEqual([
      { day: '2026-12-09', total: 7000 },
      { day: '2026-12-10', total: 0 },
      { day: '2026-12-11', total: 15000 },
    ]);
  });
});

describe('rangeFor', () => {
  it('builds half-open ranges for presets and custom dates', () => {
    const today = rangeFor('today', NOW);
    expect(today.start.toISOString()).toBe('2026-12-10T17:00:00.000Z');
    expect(today.end.toISOString()).toBe('2026-12-11T17:00:00.000Z');
    expect(rangeFor('week', NOW).start.toISOString()).toBe('2026-12-06T17:00:00.000Z'); // Mon 7 Dec WIB
    expect(rangeFor('month', NOW).start.toISOString()).toBe('2026-11-30T17:00:00.000Z');
    const custom = rangeFor('custom', NOW, '2026-12-01', '2026-12-02');
    expect(custom.start.toISOString()).toBe('2026-11-30T17:00:00.000Z');
    expect(custom.end.toISOString()).toBe('2026-12-02T17:00:00.000Z');
  });

  it('returns null-safe custom range when dates are missing or reversed', () => {
    expect(rangeFor('custom', NOW, '', '').start.toISOString()).toBe('2026-12-10T17:00:00.000Z');
    const reversed = rangeFor('custom', NOW, '2026-12-05', '2026-12-01');
    expect(reversed.start < reversed.end).toBe(true);
  });
});
