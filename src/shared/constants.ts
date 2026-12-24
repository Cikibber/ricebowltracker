// Single source of truth for Firestore field values. The Flutter app mirrors
// these strings exactly (see docs/data-model.md).

export const COLLECTIONS = {
  MENU: 'menu',
  ORDERS: 'orders',
  ORDER_EVENTS: 'events',
  ORDER_COUNTERS: 'orderCounters',
  DONBURIX_COUNTERS: 'donburixCounters',
  INGREDIENTS: 'ingredients',
  ADMINS: 'admins',
  PUBLIC_LOOKUPS: 'publicOrderLookups',
  USERS: 'users',
  SETTINGS: 'settings',
} as const;

export const PAYMENT_STATUS = { UNPAID: 'Unpaid', PAID: 'Paid' } as const;
export type PaymentStatus = (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS];

// Exact strings shared with the DonburiX Flutter app and enforced by firestore.rules.
export const ORDER_STATUS = {
  PENDING: 'Pending',
  COOKING: 'Cooking',
  READY: 'Ready',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
} as const;
export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export const ORDER_STATUS_LIST: readonly OrderStatus[] = Object.values(ORDER_STATUS);

const TERMINAL: ReadonlySet<OrderStatus> = new Set([ORDER_STATUS.DELIVERED, ORDER_STATUS.CANCELLED]);

export function isTerminal(status: OrderStatus): boolean {
  return TERMINAL.has(status);
}

/**
 * Open orders may move to any other status (admins fix mistakes). A finished order has
 * one way back, for a mis-tap: Delivered to Ready, or Cancelled to Pending. A cancelled
 * DonburiX order stays cancelled, because its stock went back on sale.
 */
export function canTransition(from: OrderStatus, to: OrderStatus, source: OrderSource = ORDER_SOURCE.TRACKER): boolean {
  if (from === ORDER_STATUS.DELIVERED) return to === ORDER_STATUS.READY;
  if (from === ORDER_STATUS.CANCELLED) return to === ORDER_STATUS.PENDING && source === ORDER_SOURCE.TRACKER;
  return from !== to;
}

/** Cancelled orders stay on record but never count as sales. */
export function countsAsRevenue(order: { orderStatus?: string }): boolean {
  return order.orderStatus !== ORDER_STATUS.CANCELLED;
}

export const SPICE_LEVELS = ['Tidak Pedas', 'Normal', 'Pedas', 'Extra Pedas'] as const;
export type SpiceLevel = (typeof SPICE_LEVELS)[number];

export const ORDER_SOURCE = { TRACKER: 'tracker', DONBURIX: 'donburix' } as const;
export type OrderSource = (typeof ORDER_SOURCE)[keyof typeof ORDER_SOURCE];

/** Legacy tracker orders have no `source`; DonburiX ids start with DX-. */
export function orderSource(order: { orderId?: string; source?: string }): OrderSource {
  if (order.source === ORDER_SOURCE.DONBURIX || order.orderId?.startsWith('DX-')) return ORDER_SOURCE.DONBURIX;
  return ORDER_SOURCE.TRACKER;
}

export const LIMITS = {
  MAX_ITEMS: 20,
  MAX_QTY: 500,
  MAX_NAME: 80,
  MAX_NOTES: 500,
} as const;

export const LIVE_WINDOW_DAYS = 30;
export const HISTORY_PAGE_SIZE = 100;
