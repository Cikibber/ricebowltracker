import { describe, expect, it } from 'vitest';
import { makeOrder } from './fixtures';
import { applyFilters, parseFilters, hasActiveFilters } from './filters';

describe('parseFilters', () => {
  it('reads known params and ignores invalid values', () => {
    const f = parseFilters(new URLSearchParams('q=budi&payment=Unpaid&status=Nope&source=donburix&from=2026-12-01&to=bad'));
    expect(f).toEqual({ q: 'budi', payment: 'Unpaid', status: '', source: 'donburix', from: '2026-12-01', to: '' });
    expect(hasActiveFilters(f)).toBe(true);
    expect(hasActiveFilters(parseFilters(new URLSearchParams()))).toBe(false);
  });
});

describe('applyFilters', () => {
  const a = makeOrder({ id: 'a', customerName: 'Budi', orderId: 'RB-261211-001', createdAt: new Date('2026-12-11T03:00:00Z') });
  const b = makeOrder({
    id: 'b', customerName: 'Sari', orderId: 'DX-261205-002', source: 'donburix',
    paymentStatus: 'Paid', orderStatus: 'Ready', createdAt: new Date('2026-12-05T03:00:00Z'),
  });
  const base = parseFilters(new URLSearchParams());

  it('matches q against name and Ref, case-insensitively', () => {
    expect(applyFilters([a, b], { ...base, q: 'sar' }).map((o) => o.id)).toEqual(['b']);
    expect(applyFilters([a, b], { ...base, q: 'rb-2612' }).map((o) => o.id)).toEqual(['a']);
  });

  it('filters by payment, status and source', () => {
    expect(applyFilters([a, b], { ...base, payment: 'Paid' }).map((o) => o.id)).toEqual(['b']);
    expect(applyFilters([a, b], { ...base, status: 'Pending' }).map((o) => o.id)).toEqual(['a']);
    expect(applyFilters([a, b], { ...base, source: 'tracker' }).map((o) => o.id)).toEqual(['a']);
  });

  it('filters by inclusive Jakarta date range', () => {
    expect(applyFilters([a, b], { ...base, from: '2026-12-06' }).map((o) => o.id)).toEqual(['a']);
    expect(applyFilters([a, b], { ...base, to: '2026-12-05' }).map((o) => o.id)).toEqual(['b']);
  });
});
