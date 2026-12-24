// Pure rules about what may be done to an order. No Firestore here, so screens can use them freely.
import { ORDER_STATUS, PAYMENT_STATUS, type MenuPriceInfo } from '../shared';
import type { Order } from './orders';

/** Tracker orders can be corrected until cancelled. DonburiX orders belong to the customer's app. */
export function canEdit(o: Order): boolean {
  return (
    o.source === 'tracker' &&
    o.orderStatus !== ORDER_STATUS.CANCELLED &&
    o.items.length > 0 &&
    o.items.every((i) => i.menuItemId !== '') // the oldest orders have no menu ids to price from
  );
}

/** Booked lines keep the price the customer agreed to; only added items use today's menu. */
export function editPriceBook(
  order: Pick<Order, 'items'>,
  menu: Readonly<Record<string, MenuPriceInfo>>,
): Record<string, MenuPriceInfo> {
  const booked = order.items.map((i) => [i.menuItemId, { name: i.name, price: i.price, isAvailable: true }] as const);
  return { ...menu, ...Object.fromEntries(booked) };
}

/** An order that can still be marked paid: unpaid and not cancelled. */
export function isCollectible(o: Order): boolean {
  return o.paymentStatus === PAYMENT_STATUS.UNPAID && o.orderStatus !== ORDER_STATUS.CANCELLED;
}
