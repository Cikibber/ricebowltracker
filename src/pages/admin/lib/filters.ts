import type { Order } from '../../../lib/orders';
import { ORDER_SOURCE, ORDER_STATUS_LIST, PAYMENT_STATUS, dayKey } from '../../../shared';

export interface OrderFilters {
  q: string;
  payment: string;
  status: string;
  source: string;
  from: string;
  to: string;
}

export const FILTER_KEYS: readonly (keyof OrderFilters)[] = ['q', 'payment', 'status', 'source', 'from', 'to'];

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const PAYMENTS: readonly string[] = Object.values(PAYMENT_STATUS);
const STATUSES: readonly string[] = ORDER_STATUS_LIST;
const SOURCES: readonly string[] = Object.values(ORDER_SOURCE);

const pick = (value: string | null, allowed: readonly string[]): string =>
  value && allowed.includes(value) ? value : '';

/** URL is the source of truth; unknown values are dropped rather than trusted. */
export function parseFilters(params: URLSearchParams): OrderFilters {
  const day = (k: string) => {
    const v = params.get(k) ?? '';
    return ISO_DAY.test(v) ? v : '';
  };
  return {
    q: (params.get('q') ?? '').slice(0, 80),
    payment: pick(params.get('payment'), PAYMENTS),
    status: pick(params.get('status'), STATUSES),
    source: pick(params.get('source'), SOURCES),
    from: day('from'),
    to: day('to'),
  };
}

export function hasActiveFilters(f: OrderFilters): boolean {
  return FILTER_KEYS.some((k) => f[k] !== '');
}

function matches(o: Order, f: OrderFilters, q: string): boolean {
  if (q && !o.customerName.toLowerCase().includes(q) && !o.orderId.toLowerCase().includes(q)) return false;
  if (f.payment && o.paymentStatus !== f.payment) return false;
  if (f.status && o.orderStatus !== f.status) return false;
  if (f.source && o.source !== f.source) return false;
  const day = dayKey(o.createdAt);
  if (f.from && day < f.from) return false;
  if (f.to && day > f.to) return false;
  return true;
}

export function applyFilters(orders: readonly Order[], f: OrderFilters): Order[] {
  const q = f.q.trim().toLowerCase();
  return orders.filter((o) => matches(o, f, q));
}
