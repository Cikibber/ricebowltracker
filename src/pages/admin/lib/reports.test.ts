import { describe, expect, it } from 'vitest';
import { makeOrder } from './fixtures';
import { dailySeries, productMix, rangeFor, changeNote, previousRange } from './reports';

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

describe('previousRange', () => {
  const NOON = new Date('2026-12-11T05:00:00Z'); // Fri 12:00 WIB
  const span = (preset: 'today' | 'week' | 'month' | 'custom', from = '', to = '') => {
    const p = previousRange(preset, rangeFor(preset, NOON, from, to), NOON);
    return [p.start.toISOString(), p.end.toISOString()];
  };

  it('compares a running period with the same elapsed part of the last one', () => {
    expect(span('today')).toEqual(['2026-12-09T17:00:00.000Z', '2026-12-10T05:00:00.000Z']);
    expect(span('week')).toEqual(['2026-11-29T17:00:00.000Z', '2026-12-04T05:00:00.000Z']);
    expect(span('month')).toEqual(['2026-10-31T17:00:00.000Z', '2026-11-11T05:00:00.000Z']);
  });

  it('compares custom days with as many days just before', () => {
    expect(span('custom', '2026-12-03', '2026-12-04')).toEqual(['2026-11-30T17:00:00.000Z', '2026-12-02T17:00:00.000Z']);
  });

  it('never runs into the current period when the last month was shorter', () => {
    const now = new Date('2027-03-31T05:00:00Z');
    const range = rangeFor('month', now);
    expect(previousRange('month', range, now).end).toEqual(range.start);
  });
});

describe('changeNote', () => {
  it('says which way it moved, and copes with an empty previous period', () => {
    expect(changeNote(120, 100, 'yesterday')).toBe('20% up on yesterday');
    expect(changeNote(50, 100, 'yesterday')).toBe('50% down on yesterday');
    expect(changeNote(100, 100, 'yesterday')).toBe('Same as yesterday');
    expect(changeNote(100, 0, 'yesterday')).toBe('Nothing billed yesterday');
  });
});
