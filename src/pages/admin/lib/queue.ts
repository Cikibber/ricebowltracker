import type { Order } from '../../../lib/orders';
import { ORDER_STATUS, PAYMENT_STATUS, countsAsRevenue, isTerminal, startOfJakartaDay, type OrderStatus } from '../../../shared';

export function todaysOrders(orders: readonly Order[], now: Date = new Date()): Order[] {
  const start = startOfJakartaDay(now).getTime();
  return orders.filter((o) => o.createdAt.getTime() >= start);
}

export type QueueStatus = 'Pending' | 'Cooking' | 'Ready';
export const QUEUE_STATUSES: readonly QueueStatus[] = ['Pending', 'Cooking', 'Ready'];

export interface QueueGroups {
  Pending: Order[];
  Cooking: Order[];
  Ready: Order[];
  done: Order[];
}

const oldestFirst = (a: Order, b: Order) => a.createdAt.getTime() - b.createdAt.getTime();

/** Kitchen order: open tickets oldest first (first in, first cooked); finished ones newest first. */
export function groupQueue(orders: readonly Order[]): QueueGroups {
  const sorted = [...orders].sort(oldestFirst);
  const byStatus = (s: OrderStatus) => sorted.filter((o) => o.orderStatus === s);
  return {
    Pending: byStatus(ORDER_STATUS.PENDING),
    Cooking: byStatus(ORDER_STATUS.COOKING),
    Ready: byStatus(ORDER_STATUS.READY),
    done: sorted.filter((o) => isTerminal(o.orderStatus)).reverse(),
  };
}

const NEXT: Partial<Record<OrderStatus, OrderStatus>> = {
  Pending: ORDER_STATUS.COOKING,
  Cooking: ORDER_STATUS.READY,
  Ready: ORDER_STATUS.DELIVERED,
};

export function nextStatus(status: OrderStatus): OrderStatus | null {
  return NEXT[status] ?? null;
}

export interface DayTotals {
  billed: number;
  collected: number;
  count: number;
}

export function dayTotals(orders: readonly Order[]): DayTotals {
  const counted = orders.filter(countsAsRevenue);
  return {
    billed: counted.reduce((s, o) => s + o.totalAmount, 0),
    collected: counted.filter((o) => o.paymentStatus === PAYMENT_STATUS.PAID).reduce((s, o) => s + o.totalAmount, 0),
    count: counted.length,
  };
}
