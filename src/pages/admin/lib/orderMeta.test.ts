import { describe, expect, it } from 'vitest';
import { makeOrder } from './fixtures';
import { errorText, csvFilename, itemsSummary, lookupCodeOf, newDonburixIds, ordersCsv, reminderLink, statusUrlOf } from './orderMeta';

describe('order meta', () => {
  it('extracts the lookup code from lookupKey, or null', () => {
    expect(lookupCodeOf(makeOrder())).toBe('ABCDEFGH');
    expect(lookupCodeOf(makeOrder({ lookupKey: null }))).toBeNull();
  });

  it('summarises items', () => {
    const o = makeOrder({
      items: [
        { menuItemId: 'a', name: 'Gyudon', qty: 2, price: 1 },
        { menuItemId: 'b', name: 'Ocha', qty: 1, price: 1 },
      ],
    });
    expect(itemsSummary(o)).toBe('2× Gyudon, 1× Ocha');
  });

  it('builds a status link and a WhatsApp reminder only when possible', () => {
    const o = makeOrder();
    expect(statusUrlOf('https://x.test', o)).toBe('https://x.test/status#ref=RB-261211-001&code=ABCDEFGH');
    const link = reminderLink('https://x.test', o);
    expect(link).toMatch(/^https:\/\/wa\.me\/6281234567890\?text=/);
    expect(decodeURIComponent(link ?? '')).toContain('RB-261211-001');
    expect(reminderLink('https://x.test', makeOrder({ customerPhone: '' }))).toBeNull();
    expect(statusUrlOf('https://x.test', makeOrder({ lookupKey: null }))).toBeNull();
  });
});

describe('ordersCsv', () => {
  it('starts with the BOM, has a header row and escapes formula cells', () => {
    const csv = ordersCsv([makeOrder({ customerName: '=HYPERLINK("x")' })]);
    expect(csv.startsWith('﻿')).toBe(true);
    const [header, row] = csv.slice(1).split('\n');
    expect(header).toContain('"Ref"');
    expect(header).toContain('"Total"');
    expect(row).toContain(`"'=HYPERLINK(""x"")"`);
    expect(row).toContain('50000');
  });

  it('names the file by date range', () => {
    expect(csvFilename({ from: '2026-12-01', to: '2026-12-11' }, new Date('2026-12-11T10:00:00Z'))).toBe(
      'orders-2026-12-01_2026-12-11.csv',
    );
    expect(csvFilename({ from: '', to: '' }, new Date('2026-12-11T10:00:00Z'))).toBe('orders-all_2026-12-11.csv');
  });
});

describe('newDonburixIds', () => {
  it('returns DonburiX ids not seen before', () => {
    const seen = new Set(['a']);
    const orders = [
      makeOrder({ id: 'a', source: 'donburix' }),
      makeOrder({ id: 'b', source: 'donburix' }),
      makeOrder({ id: 'c', source: 'tracker' }),
    ];
    expect(newDonburixIds(seen, orders)).toEqual(['b']);
  });
});

describe('errorText', () => {
  it('says nothing was saved when the connection is down', () => {
    expect(errorText(Object.assign(new Error('client is offline'), { code: 'unavailable' }))).toMatch(/nothing was saved/);
    expect(errorText(new Error('Total harus lebih dari 0.'))).toBe('Total harus lebih dari 0.');
  });
});
