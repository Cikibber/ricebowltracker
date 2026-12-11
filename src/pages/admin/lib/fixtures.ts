import type { Order } from '../../../lib/orders';

/** Test helper: a complete Order with sensible defaults. */
export function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'o1',
    orderId: 'RB-261211-001',
    source: 'tracker',
    userId: '',
    customerName: 'Budi Santoso',
    customerPhone: '6281234567890',
    customerEmail: '',
    items: [{ menuItemId: 'm1', name: 'Gyudon', qty: 2, price: 25000 }],
    subtotal: 50000,
    adjustment: 0,
    adjustmentNote: '',
    totalAmount: 50000,
    paymentStatus: 'Unpaid',
    orderStatus: 'Pending',
    spiceLevel: 'Normal',
    deliveryNotes: '',
    orderType: '',
    arrived: false,
    stockUse: {},
    lookupKey: 'RB-261211-001-ABCDEFGH',
    createdAt: new Date('2026-12-11T03:00:00Z'),
    paidAt: null,
    ...overrides,
  };
}
