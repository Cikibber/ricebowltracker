import { maskName } from './privacy';
import type { OrderStatus, PaymentStatus, SpiceLevel } from './constants';

export interface LookupSource {
  orderId: string;
  customerName: string;
  items: ReadonlyArray<{ name: string; qty: number; price: number }>;
  totalAmount: number;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  spiceLevel?: SpiceLevel | string;
}

export interface PublicLookupFields {
  orderId: string;
  customerName: string;
  items: Array<{ name: string; qty: number; price: number }>;
  totalAmount: number;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  spiceLevel: string;
}

/** Fields safe to expose publicly. No phone, notes, or full name. Timestamps are added by the writer. */
export function buildPublicLookupFields(o: LookupSource): PublicLookupFields {
  return {
    orderId: o.orderId,
    customerName: maskName(o.customerName),
    items: o.items.map(({ name, qty, price }) => ({ name, qty, price })),
    totalAmount: o.totalAmount,
    paymentStatus: o.paymentStatus,
    orderStatus: o.orderStatus,
    spiceLevel: o.spiceLevel ?? 'Normal',
  };
}
