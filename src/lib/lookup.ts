import { doc, getDoc, Timestamp, type Firestore } from 'firebase/firestore';
import { COLLECTIONS, ORDER_STATUS_LIST } from '../shared/constants';
import type { PublicLookupFields } from '../shared/lookup';
import { isValidLookupKey, lookupKey } from '../shared/orderId';

export interface PublicOrder extends PublicLookupFields {
  createdAt: Date | null;
}

export type LookupResult =
  | { kind: 'found'; order: PublicOrder }
  | { kind: 'not-found' }
  | { kind: 'invalid' };

/** Ref # and code as the customer typed them, normalised to the doc id. */
export function toLookupKey(ref: string, code: string): string {
  return lookupKey(ref.trim().toUpperCase(), code.trim().toUpperCase().replace(/[^A-Z0-9]/g, ''));
}

function toItems(raw: unknown): PublicLookupFields['items'] {
  if (!Array.isArray(raw)) return [];
  return raw.map((it: Record<string, unknown>) => ({
    name: String(it?.name ?? 'Menu'),
    qty: Number(it?.qty) || 0,
    price: Number(it?.price) || 0,
  }));
}

export async function fetchPublicOrder(db: Firestore, ref: string, code: string): Promise<LookupResult> {
  const key = toLookupKey(ref, code);
  if (!isValidLookupKey(key)) return { kind: 'invalid' };
  const snap = await getDoc(doc(db, COLLECTIONS.PUBLIC_LOOKUPS, key));
  if (!snap.exists()) return { kind: 'not-found' };
  const d = snap.data();
  return {
    kind: 'found',
    order: {
      orderId: String(d.orderId ?? ''),
      customerName: String(d.customerName ?? 'Pelanggan'),
      items: toItems(d.items),
      totalAmount: Number(d.totalAmount ?? 0),
      paymentStatus: d.paymentStatus === 'Paid' ? 'Paid' : 'Unpaid',
      orderStatus: (ORDER_STATUS_LIST as readonly string[]).includes(d.orderStatus) ? d.orderStatus : 'Pending',
      spiceLevel: String(d.spiceLevel ?? 'Normal'),
      createdAt: d.createdAt instanceof Timestamp ? d.createdAt.toDate() : null,
    },
  };
}

/**
 * Link the admin shares on WhatsApp so the customer never types the code.
 * Ref and code ride in the fragment, which browsers never send to the server,
 * so the code stays out of hosting logs.
 */
export function statusLink(origin: string, ref: string, code: string): string {
  const url = new URL('/status', origin);
  url.hash = new URLSearchParams({ ref, code }).toString();
  return url.toString();
}

/** Reads ref/code from the fragment, falling back to the query of older links. */
export function readStatusParams(hash: string, search: string): { ref: string; code: string } {
  const fromHash = new URLSearchParams(hash.replace(/^#/, ''));
  const source = fromHash.has('code') ? fromHash : new URLSearchParams(search);
  return { ref: source.get('ref') ?? '', code: source.get('code') ?? '' };
}
