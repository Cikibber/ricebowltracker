import type { Order } from '../../../lib/orders';
import {
  JAKARTA_OFFSET_MS,
  addDays,
  countsAsRevenue,
  dayKey,
  startOfJakartaDay,
  startOfJakartaMonth,
  startOfJakartaWeek,
} from '../../../shared';

export type MixRow = {
  name: string;
  qty: number;
  revenue: number;
};

export function productMix(orders: readonly Order[]): MixRow[] {
  const rows = new Map<string, MixRow>();
  for (const order of orders.filter(countsAsRevenue)) {
    for (const item of order.items) {
      const prev = rows.get(item.name) ?? { name: item.name, qty: 0, revenue: 0 };
      rows.set(item.name, { ...prev, qty: prev.qty + item.qty, revenue: prev.revenue + item.qty * item.price });
    }
  }
  return [...rows.values()].sort((a, b) => b.revenue - a.revenue || a.name.localeCompare(b.name));
}

export interface DayPoint {
  day: string;
  total: number;
}

/** Billed revenue per Jakarta day for the last `days` days, oldest first, today last. */
export function dailySeries(orders: readonly Order[], now: Date = new Date(), days = 30): DayPoint[] {
  const totals = new Map<string, number>();
  for (const o of orders.filter(countsAsRevenue)) {
    const key = dayKey(o.createdAt);
    totals.set(key, (totals.get(key) ?? 0) + o.totalAmount);
  }
  const today = startOfJakartaDay(now);
  return Array.from({ length: days }, (_, i) => {
    const day = dayKey(addDays(today, i - days + 1));
    return { day, total: totals.get(day) ?? 0 };
  });
}

export type RangePreset = 'today' | 'week' | 'month' | 'custom';

export interface DateRange {
  start: Date;
  end: Date;
}

/** Jakarta midnight of a YYYY-MM-DD string, or null when unreadable. */
function jakartaDay(iso: string): Date | null {
  const t = Date.parse(`${iso}T00:00:00Z`);
  return Number.isNaN(t) ? null : new Date(t - JAKARTA_OFFSET_MS);
}

/** Half-open [start, end) range for a preset; custom days are inclusive of `to`. */
export function rangeFor(preset: RangePreset, now: Date = new Date(), from = '', to = ''): DateRange {
  const tomorrow = addDays(startOfJakartaDay(now), 1);
  if (preset === 'week') return { start: startOfJakartaWeek(now), end: tomorrow };
  if (preset === 'month') return { start: startOfJakartaMonth(now), end: tomorrow };
  if (preset === 'custom') {
    const a = jakartaDay(from) ?? startOfJakartaDay(now);
    const b = jakartaDay(to) ?? a;
    const [lo, hi] = a <= b ? [a, b] : [b, a];
    return { start: lo, end: addDays(hi, 1) };
  }
  return { start: startOfJakartaDay(now), end: tomorrow };
}
