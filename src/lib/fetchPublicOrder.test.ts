import { beforeEach, describe, expect, it, vi } from 'vitest';

const getDoc = vi.fn();
vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...path: string[]) => ({ path: path.join('/') }),
  getDoc: (ref: unknown) => getDoc(ref),
  Timestamp: class {
    constructor(private readonly d: Date) {}
    toDate() {
      return this.d;
    }
  },
}));

const { Timestamp } = await import('firebase/firestore');
const { fetchPublicOrder } = await import('./lookup');
const db = {} as never;

beforeEach(() => getDoc.mockReset());

describe('fetchPublicOrder', () => {
  it('rejects malformed input without reading Firestore', async () => {
    await expect(fetchPublicOrder(db, 'RB-261211-001', '6222')).resolves.toEqual({ kind: 'invalid' });
    expect(getDoc).not.toHaveBeenCalled();
  });

  it('reads the exact normalised key and maps the document', async () => {
    const created = new Date('2026-12-11T05:00:00Z');
    getDoc.mockResolvedValueOnce({
      exists: () => true,
      data: () => ({
        orderId: 'RB-261211-001', customerName: 'Budi S.', items: [{ name: 'Ricebowl', qty: 2, price: 15000 }],
        totalAmount: 30000, paymentStatus: 'Paid', orderStatus: 'Cooking', createdAt: new (Timestamp as never as new (d: Date) => unknown)(created),
      }),
    });
    const r = await fetchPublicOrder(db, 'rb-261211-001', 'k7qm2pxa');
    expect(getDoc).toHaveBeenCalledWith({ path: 'publicOrderLookups/RB-261211-001-K7QM2PXA' });
    expect(r).toEqual({
      kind: 'found',
      order: expect.objectContaining({ customerName: 'Budi S.', totalAmount: 30000, paymentStatus: 'Paid', createdAt: created }),
    });
  });

  it('defaults unknown fields and reports missing docs', async () => {
    getDoc.mockResolvedValueOnce({ exists: () => true, data: () => ({ paymentStatus: 'weird' }) });
    const r = await fetchPublicOrder(db, 'RB-261211-001', 'K7QM2PXA');
    expect(r).toEqual({ kind: 'found', order: expect.objectContaining({ paymentStatus: 'Unpaid', items: [], createdAt: null }) });

    getDoc.mockResolvedValueOnce({ exists: () => false });
    await expect(fetchPublicOrder(db, 'RB-261211-001', 'K7QM2PXA')).resolves.toEqual({ kind: 'not-found' });
  });
});
