import type { TrackerOrderInput } from '../../../lib/orderForm';
import type { Order } from '../../../lib/orders';
import { LIMITS, SPICE_LEVELS, priceItems, type MenuPriceInfo, type SpiceLevel } from '../../../shared';

export interface NewOrderDraft {
  customerName: string;
  customerPhone: string;
  qty: Readonly<Record<string, number>>;
  adjustment: number;
  adjustmentNote: string;
  spiceLevel: SpiceLevel;
  deliveryNotes: string;
  paymentStatus: 'Paid' | 'Unpaid';
  orderStatus: string;
}

export const EMPTY_DRAFT: NewOrderDraft = {
  customerName: '',
  customerPhone: '',
  qty: {},
  adjustment: 0,
  adjustmentNote: '',
  spiceLevel: 'Normal',
  deliveryNotes: '',
  paymentStatus: 'Unpaid',
  orderStatus: 'Pending',
};

function qtyOf(order: Order): Record<string, number> {
  return order.items.reduce<Record<string, number>>(
    (qty, i) => (i.menuItemId ? { ...qty, [i.menuItemId]: (qty[i.menuItemId] ?? 0) + i.qty } : qty),
    {},
  );
}

/** Everything on the order, ready to correct. */
export function draftFromOrder(order: Order): NewOrderDraft {
  return {
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    qty: qtyOf(order),
    adjustment: order.adjustment,
    adjustmentNote: order.adjustmentNote,
    spiceLevel: SPICE_LEVELS.find((s) => s === order.spiceLevel) ?? 'Normal',
    deliveryNotes: order.deliveryNotes,
    paymentStatus: order.paymentStatus,
    orderStatus: order.orderStatus,
  };
}

/** The same customer and food as a new, unpaid order. One-off fees and discounts are not carried over. */
export function repeatDraft(order: Order): NewOrderDraft {
  const { adjustment, adjustmentNote, paymentStatus, orderStatus } = EMPTY_DRAFT;
  return { ...draftFromOrder(order), adjustment, adjustmentNote, paymentStatus, orderStatus };
}

export function withQty(draft: NewOrderDraft, menuItemId: string, delta: number): NewOrderDraft {
  const next = Math.min(LIMITS.MAX_QTY, Math.max(0, (draft.qty[menuItemId] ?? 0) + delta));
  return { ...draft, qty: { ...draft.qty, [menuItemId]: next } };
}

export function draftItems(draft: NewOrderDraft): { menuItemId: string; qty: number }[] {
  return Object.entries(draft.qty)
    .filter(([, qty]) => qty > 0)
    .map(([menuItemId, qty]) => ({ menuItemId, qty }));
}

/** Live preview with the same pricing as the write; null when the lines cannot be priced. */
export function previewTotal(
  draft: NewOrderDraft,
  menu: Readonly<Record<string, MenuPriceInfo>>,
): { subtotal: number; total: number } | null {
  const items = draftItems(draft);
  if (items.length === 0) return { subtotal: 0, total: draft.adjustment };
  try {
    const { subtotal } = priceItems(items, menu);
    return { subtotal, total: subtotal + draft.adjustment };
  } catch {
    return null;
  }
}

export function toInput(draft: NewOrderDraft): TrackerOrderInput {
  return {
    customerName: draft.customerName.trim(),
    customerPhone: draft.customerPhone.trim(),
    items: draftItems(draft),
    adjustment: draft.adjustment,
    adjustmentNote: draft.adjustmentNote.trim(),
    paymentStatus: draft.paymentStatus,
    orderStatus: draft.orderStatus,
    spiceLevel: draft.spiceLevel,
    deliveryNotes: draft.deliveryNotes.trim(),
  };
}
