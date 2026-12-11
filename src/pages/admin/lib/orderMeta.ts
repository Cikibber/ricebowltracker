import type { Order } from '../../../lib/orders';
import { formatDateTime } from '../../../lib/format';
import { statusLink } from '../../../lib/lookup';
import { paymentReminder, waLink } from '../../../lib/whatsapp';
import { CSV_BOM, dayKey, toCsv } from '../../../shared';

/** Tracker lookup keys end in the 8-char code; legacy and DonburiX orders have none. */
export function lookupCodeOf(order: Order): string | null {
  if (!order.lookupKey) return null;
  return order.lookupKey.split('-').at(-1) ?? null;
}

export function itemsSummary(order: Order): string {
  return order.items.map((i) => `${i.qty}× ${i.name}`).join(', ');
}

export function statusUrlOf(origin: string, order: Order): string | null {
  const code = lookupCodeOf(order);
  return code ? statusLink(origin, order.orderId, code) : null;
}

/** wa.me payment reminder with the status link, or null when phone or code is missing. */
export function reminderLink(origin: string, order: Order): string | null {
  const url = statusUrlOf(origin, order);
  if (!url || !order.customerPhone) return null;
  return waLink(order.customerPhone, paymentReminder(order.customerName, order.orderId, order.totalAmount, url));
}

export function ordersCsv(orders: readonly Order[]): string {
  const rows = orders.map((o) => ({
    Ref: o.orderId,
    Time: formatDateTime(o.createdAt),
    Source: o.source,
    Customer: o.customerName,
    Phone: o.customerPhone,
    Items: itemsSummary(o),
    Subtotal: o.subtotal,
    Adjustment: o.adjustment,
    Total: o.totalAmount,
    Payment: o.paymentStatus,
    Status: o.orderStatus,
    Notes: o.deliveryNotes,
  }));
  return CSV_BOM + toCsv(rows);
}

export function csvFilename(range: { from: string; to: string }, now: Date = new Date()): string {
  return `orders-${range.from || 'all'}_${range.to || dayKey(now)}.csv`;
}

export function newDonburixIds(seen: ReadonlySet<string>, orders: readonly Order[]): string[] {
  return orders.filter((o) => o.source === 'donburix' && !seen.has(o.id)).map((o) => o.id);
}

export function errorText(err: unknown): string {
  return err instanceof Error && err.message ? err.message : 'Something went wrong. Try again.';
}
