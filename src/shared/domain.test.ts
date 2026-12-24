import { describe, it, expect } from 'vitest';
import {
  formatOrderId,
  dayKey,
  lookupKey,
  generateLookupCode,
  normalizePhone,
  isValidLookupKey,
} from './orderId';
import { maskName } from './privacy';
import { priceItems, PricingError } from './pricing';
import { toCsv, escapeCsvCell } from './csv';
import { canTransition, countsAsRevenue, orderSource, ORDER_STATUS } from './constants';
import { orderInputSchema } from './schema';
import { startOfJakartaDay, startOfJakartaWeek, startOfJakartaMonth, addDays } from './time';
import { buildPublicLookupFields } from './lookup';

describe('orderId', () => {
  it('formats RB-YYMMDD-NNN in Jakarta time so the year is part of the id', () => {
    // 2026-12-10T18:30Z is already 2026-12-11 01:30 in Jakarta (UTC+7)
    const d = new Date('2026-12-10T18:30:00Z');
    expect(formatOrderId(d, 7)).toBe('RB-261211-007');
  });

  it('does not collide across years for the same calendar day', () => {
    const a = formatOrderId(new Date('2026-12-11T05:00:00Z'), 1);
    const b = formatOrderId(new Date('2027-12-11T05:00:00Z'), 1);
    expect(a).not.toBe(b);
  });

  it('pads sequence to 3 digits but allows growth past 999', () => {
    const d = new Date('2026-01-02T05:00:00Z');
    expect(formatOrderId(d, 1)).toBe('RB-260102-001');
    expect(formatOrderId(d, 1234)).toBe('RB-260102-1234');
  });

  it('dayKey uses the Jakarta calendar day', () => {
    expect(dayKey(new Date('2026-12-10T18:30:00Z'))).toBe('2026-12-11');
  });

  it('normalizePhone converts local 08xx and +62 formats to 62xxx digits', () => {
    expect(normalizePhone('0812-8283-6222')).toBe('6281282836222');
    expect(normalizePhone('+62 812 8283 6222')).toBe('6281282836222');
    expect(normalizePhone('')).toBe('');
    expect(normalizePhone('abc')).toBe('');
  });

  it('normalizePhone drops the stray trunk 0 after +62', () => {
    expect(normalizePhone('+62 0812 8283 6222')).toBe('6281282836222');
  });

  it('formatOrderId rejects bad sequences and invalid dates', () => {
    expect(() => formatOrderId(new Date('2026-01-02T05:00:00Z'), 0)).toThrow();
    expect(() => formatOrderId(new Date('2026-01-02T05:00:00Z'), 1.5)).toThrow();
    expect(() => formatOrderId(new Date('nope'), 1)).toThrow();
  });

  it('generateLookupCode is 8 unambiguous chars, independent of the phone', () => {
    const code = generateLookupCode();
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    const fixed = generateLookupCode(() => new Uint8Array(8)); // all-zero bytes
    expect(fixed).toBe('AAAAAAAA');
    const many = new Set(Array.from({ length: 200 }, () => generateLookupCode()));
    expect(many.size).toBe(200);
  });

  it('lookupKey joins id and code and validates both new and legacy ids', () => {
    expect(lookupKey('RB-261211-007', 'K7QM2PXA')).toBe('RB-261211-007-K7QM2PXA');
    expect(isValidLookupKey('RB-261211-007-K7QM2PXA')).toBe(true);
    expect(isValidLookupKey('RB-1211-007-K7QM2PXA')).toBe(true); // legacy MMDD
    expect(isValidLookupKey('RB-261211-007')).toBe(false); // code required
    expect(isValidLookupKey('RB-261211-007-6222')).toBe(false); // old 4-digit code
    expect(isValidLookupKey('RB-261211-007-K7QM2PX0')).toBe(false); // 0 is ambiguous
    expect(isValidLookupKey('DX-20261211-001-K7QM2PXA')).toBe(false);
  });
});

describe('maskName', () => {
  it('keeps first name and initial of the last word', () => {
    expect(maskName('Budi Santoso')).toBe('Budi S.');
    expect(maskName('  ani  ')).toBe('Ani');
    expect(maskName('Siti Nur Aisyah')).toBe('Siti A.');
    expect(maskName('')).toBe('Pelanggan');
    expect(maskName('Budi 😀ceria')).toBe('Budi 😀.');
  });
});

describe('priceItems', () => {
  const menu = {
    ricebowl: { name: 'Ricebowl', price: 15000, isAvailable: true },
    lunch: { name: 'Lunch Catering', price: 27000, isAvailable: true },
    soldout: { name: 'Old', price: 10000, isAvailable: false },
  };

  it('prices from the menu, never from client-supplied prices', () => {
    const res = priceItems([{ menuItemId: 'ricebowl', qty: 2, price: 1 }], menu);
    expect(res.items).toEqual([{ menuItemId: 'ricebowl', name: 'Ricebowl', qty: 2, price: 15000 }]);
    expect(res.subtotal).toBe(30000);
  });

  it('merges duplicate lines and sums totals', () => {
    const res = priceItems(
      [{ menuItemId: 'ricebowl', qty: 1 }, { menuItemId: 'lunch', qty: 1 }, { menuItemId: 'ricebowl', qty: 2 }],
      menu,
    );
    expect(res.items.find((i) => i.menuItemId === 'ricebowl')?.qty).toBe(3);
    expect(res.subtotal).toBe(72000);
  });

  it('rejects unknown, unavailable, or bad-qty items', () => {
    expect(() => priceItems([{ menuItemId: 'nope', qty: 1 }], menu)).toThrow(PricingError);
    expect(() => priceItems([{ menuItemId: 'soldout', qty: 1 }], menu)).toThrow(/tidak tersedia/i);
    expect(() => priceItems([{ menuItemId: 'ricebowl', qty: 0 }], menu)).toThrow(PricingError);
    expect(() => priceItems([{ menuItemId: 'ricebowl', qty: 1.5 }], menu)).toThrow(PricingError);
    expect(() => priceItems([], menu)).toThrow(PricingError);
  });

  it('re-checks the qty cap after merging duplicate lines', () => {
    expect(() =>
      priceItems([{ menuItemId: 'ricebowl', qty: 500 }, { menuItemId: 'ricebowl', qty: 1 }], menu),
    ).toThrow(PricingError);
  });
});

describe('csv', () => {
  it('neutralises spreadsheet formulas', () => {
    expect(escapeCsvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(escapeCsvCell('+62812')).toBe(`"'+62812"`);
    expect(escapeCsvCell('@cmd')).toBe(`"'@cmd"`);
    expect(escapeCsvCell('-1')).toBe(`"'-1"`);
  });

  it('keeps numbers numeric (negatives allowed) and quotes text', () => {
    expect(escapeCsvCell(15000)).toBe('15000');
    expect(escapeCsvCell(-500)).toBe('-500');
    expect(escapeCsvCell('Budi')).toBe('"Budi"');
  });

  it('builds a header + rows document', () => {
    const out = toCsv([{ a: 'x', b: 1 }, { a: 'y', b: 2 }]);
    expect(out).toBe('"a","b"\n"x",1\n"y",2');
    expect(toCsv([])).toBe('');
    expect(toCsv([{ a: 1 }, { a: 2, b: 'x' }])).toBe('"a","b"\n1,""\n2,"x"');
  });
});

describe('order status machine (shared with DonburiX)', () => {
  it('uses the exact DonburiX status strings', () => {
    expect(Object.values(ORDER_STATUS)).toEqual(['Pending', 'Cooking', 'Ready', 'Delivered', 'Cancelled']);
  });

  it('allows corrections between open states and one step back out of a finished one', () => {
    expect(canTransition(ORDER_STATUS.PENDING, ORDER_STATUS.COOKING)).toBe(true);
    expect(canTransition(ORDER_STATUS.READY, ORDER_STATUS.COOKING)).toBe(true);
    expect(canTransition(ORDER_STATUS.COOKING, ORDER_STATUS.CANCELLED)).toBe(true);
    expect(canTransition(ORDER_STATUS.DELIVERED, ORDER_STATUS.PENDING)).toBe(false);
    expect(canTransition(ORDER_STATUS.CANCELLED, ORDER_STATUS.COOKING)).toBe(false);
    expect(canTransition(ORDER_STATUS.DELIVERED, ORDER_STATUS.READY)).toBe(true);
    expect(canTransition(ORDER_STATUS.CANCELLED, ORDER_STATUS.PENDING)).toBe(true);
    // its stock is already back on sale
    expect(canTransition(ORDER_STATUS.CANCELLED, ORDER_STATUS.PENDING, 'donburix')).toBe(false);
    expect(canTransition(ORDER_STATUS.PENDING, ORDER_STATUS.PENDING)).toBe(false);
  });

  it('cancelled orders never count as revenue', () => {
    expect(countsAsRevenue({ orderStatus: 'Cancelled' })).toBe(false);
    expect(countsAsRevenue({ orderStatus: 'Delivered' })).toBe(true);
    expect(countsAsRevenue({ orderStatus: 'Pending' })).toBe(true);
  });

  it('detects the order source from the id when the field is missing', () => {
    expect(orderSource({ orderId: 'DX-20261211-001' })).toBe('donburix');
    expect(orderSource({ orderId: 'RB-261211-001' })).toBe('tracker');
    expect(orderSource({ orderId: 'RB-1211-001', source: 'donburix' })).toBe('donburix');
  });
});

describe('orderInputSchema', () => {
  it('requires a name and at least one item', () => {
    expect(orderInputSchema.safeParse({ customerName: '', items: [] }).success).toBe(false);
    const ok = orderInputSchema.safeParse({
      customerName: 'Budi',
      customerPhone: '08128283622',
      items: [{ menuItemId: 'ricebowl', qty: 1 }],
    });
    expect(ok.success).toBe(true);
  });

  it('caps item count', () => {
    const r = orderInputSchema.safeParse({
      customerName: 'B',
      items: Array.from({ length: 30 }, () => ({ menuItemId: 'x', qty: 1 })),
    });
    expect(r.success).toBe(false);
  });
});

describe('time', () => {
  it('startOfJakartaDay returns 00:00 Jakarta (17:00Z previous day)', () => {
    const s = startOfJakartaDay(new Date('2026-12-11T05:00:00Z'));
    expect(s.toISOString()).toBe('2026-12-10T17:00:00.000Z');
  });

  it('startOfJakartaWeek is Monday 00:00 WIB, including from Sunday night', () => {
    // Sun 2026-12-13 23:59 WIB = 16:59Z
    expect(startOfJakartaWeek(new Date('2026-12-13T16:59:00Z')).toISOString()).toBe('2026-12-06T17:00:00.000Z');
    // Mon 2026-12-14 00:00 WIB = 2026-12-13T17:00Z
    expect(startOfJakartaWeek(new Date('2026-12-13T17:00:00Z')).toISOString()).toBe('2026-12-13T17:00:00.000Z');
  });

  it('startOfJakartaMonth rolls over at 17:00Z on the last UTC day', () => {
    expect(startOfJakartaMonth(new Date('2026-12-31T17:00:00Z')).toISOString()).toBe('2026-12-31T17:00:00.000Z');
    expect(startOfJakartaMonth(new Date('2026-12-31T16:59:00Z')).toISOString()).toBe('2026-11-30T17:00:00.000Z');
  });

  it('addDays shifts by whole days', () => {
    expect(addDays(new Date('2026-12-11T00:00:00Z'), -1).toISOString()).toBe('2026-12-10T00:00:00.000Z');
  });
});

describe('buildPublicLookupFields', () => {
  it('never exposes phone, notes, or the full name', () => {
    const out = buildPublicLookupFields({
      orderId: 'RB-261211-001',
      customerName: 'Budi Santoso',
      items: [{ name: 'Ricebowl', qty: 1, price: 15000 }],
      totalAmount: 15000,
      paymentStatus: 'Unpaid',
      orderStatus: 'Pending',
      // extra private fields a caller might pass by accident
      ...({ customerPhone: '6281', deliveryNotes: 'rumah pagar hijau' } as object),
    });
    expect(out.customerName).toBe('Budi S.');
    expect(JSON.stringify(out)).not.toMatch(/6281|pagar|Santoso/);
  });
});

describe('csv cells split by a semicolon locale', () => {
  it('neutralises a formula hidden after a separator', () => {
    expect(escapeCsvCell('a;=1+1')).toBe(`"a;'=1+1"`);
    expect(escapeCsvCell('a\n@x')).toBe(`"a\n'@x"`);
    expect(escapeCsvCell('x;"=1+1;')).toBe(`"x;""'=1+1;"`);
    expect(escapeCsvCell('Budi; tidak pedas')).toBe('"Budi; tidak pedas"');
  });
});
