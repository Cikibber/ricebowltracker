import { describe, expect, it } from 'vitest';
import { makeOrder } from './fixtures';
import { EMPTY_DRAFT, draftItems, previewTotal, toInput, withQty, draftFromOrder, repeatDraft } from './newOrderDraft';

const menu = {
  m1: { name: 'Gyudon', price: 25000, isAvailable: true },
  m2: { name: 'Off', price: 1000, isAvailable: false },
};

describe('newOrderDraft', () => {
  it('steps quantities within 0..MAX and drops zero lines', () => {
    let d = withQty(EMPTY_DRAFT, 'm1', 1);
    d = withQty(d, 'm1', 1);
    d = withQty(withQty(d, 'm2', 1), 'm2', -1);
    expect(withQty(EMPTY_DRAFT, 'm1', -1).qty.m1).toBe(0);
    expect(draftItems(d)).toEqual([{ menuItemId: 'm1', qty: 2 }]);
    expect(EMPTY_DRAFT.qty).toEqual({});
  });

  it('previews subtotal plus signed adjustment, null when unpriceable', () => {
    const d = { ...withQty(EMPTY_DRAFT, 'm1', 2), adjustment: -5000 };
    expect(previewTotal(d, menu)).toEqual({ subtotal: 50000, total: 45000 });
    expect(previewTotal(withQty(EMPTY_DRAFT, 'm2', 1), menu)).toBeNull();
    expect(previewTotal(EMPTY_DRAFT, menu)).toEqual({ subtotal: 0, total: 0 });
  });

  it('trims text fields for submission', () => {
    const input = toInput({ ...EMPTY_DRAFT, customerName: '  Rina ', deliveryNotes: ' x ' });
    expect(input.customerName).toBe('Rina');
    expect(input.deliveryNotes).toBe('x');
  });
});

describe('drafts from an existing order', () => {
  const order = makeOrder({ adjustment: 5000, adjustmentNote: 'Ongkir', paymentStatus: 'Paid', orderStatus: 'Delivered', spiceLevel: 'Pedas' });

  it('edit keeps everything', () => {
    expect(draftFromOrder(order)).toMatchObject({ customerName: 'Budi Santoso', qty: { m1: 2 }, adjustment: 5000, spiceLevel: 'Pedas' });
  });

  it('repeat starts unpaid and pending, without the old delivery fee', () => {
    expect(repeatDraft(order)).toMatchObject({ qty: { m1: 2 }, adjustment: 0, adjustmentNote: '', paymentStatus: 'Unpaid', orderStatus: 'Pending' });
  });
});
