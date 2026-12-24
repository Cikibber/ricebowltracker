import { describe, expect, it } from 'vitest';
import indexes from '../../firestore.indexes.json';
import { makeOrder } from '../pages/admin/lib/fixtures';
import { canEdit, editPriceBook, isCollectible } from './orderRules';

describe('canEdit', () => {
  it('allows tracker orders until cancelled', () => {
    expect(canEdit(makeOrder())).toBe(true);
    expect(canEdit(makeOrder({ orderStatus: 'Cancelled' }))).toBe(false);
    expect(canEdit(makeOrder({ source: 'donburix' }))).toBe(false);
  });

  it('refuses legacy orders whose items cannot be priced', () => {
    expect(canEdit(makeOrder({ items: [{ menuItemId: '', name: 'Ricebowl', qty: 1, price: 15000 }] }))).toBe(false);
  });
});

describe('editPriceBook', () => {
  it('keeps the agreed price for booked items and today\'s menu for the rest', () => {
    const book = editPriceBook(makeOrder(), {
      m1: { name: 'Gyudon', price: 99000, isAvailable: false },
      m2: { name: 'Katsudon', price: 30000, isAvailable: true },
    });
    expect(book.m1).toEqual({ name: 'Gyudon', price: 25000, isAvailable: true });
    expect(book.m2?.price).toBe(30000);
  });
});

describe('isCollectible', () => {
  it('is unpaid and not cancelled', () => {
    expect(isCollectible(makeOrder())).toBe(true);
    expect(isCollectible(makeOrder({ paymentStatus: 'Paid' }))).toBe(false);
    expect(isCollectible(makeOrder({ orderStatus: 'Cancelled' }))).toBe(false);
  });
});

// The emulator runs any query; production refuses a sum() whose field is not indexed.
// Mirrors the queries in fetchReceivables and summarizeRange (orders.ts).
describe('firestore.indexes.json', () => {
  const declared = indexes.indexes.map((i) => i.fields.map((f) => f.fieldPath).join(','));

  it.each([
    'paymentStatus,orderStatus,totalAmount',
    'createdAt,totalAmount',
    'orderStatus,createdAt,totalAmount',
    'paymentStatus,orderStatus,createdAt,totalAmount',
    'orderStatus,paidAt,totalAmount',
  ])('covers the money total on %s', (fields) => {
    expect(declared).toContain(fields);
  });
});
