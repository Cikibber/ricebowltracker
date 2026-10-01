import { useState, useCallback } from 'react';
import { collection, doc, getDoc, query, where, limit, getDocs } from 'firebase/firestore';
import { db } from '../firebase';

/**
 * Public payment-status lookup.
 * Reads ONLY the `publicOrderLookups` collection (safe display fields, no admin notes).
 * Never subscribes to the full orders collection.
 * Search is case-insensitive on name, exact on Ref # (RB-MMDD-NNN).
 * Note: Firestore rules throttle this collection, so require >= 3 chars.
 */
export function usePublicOrderSearch() {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState(null);

  const search = useCallback(async (searchInput) => {
    const trimmed = (searchInput || '').trim();
    if (trimmed.length < 3) {
      setResults([]);
      setHasSearched(false);
      setError(new Error('Masukkan minimal 3 karakter (nama atau Order ID).'));
      return;
    }

    setLoading(true);
    setHasSearched(true);
    setError(null);

    try {
      const lookups = collection(db, 'publicOrderLookups');
      const upper = trimmed.toUpperCase();

      // 1) Direct Ref # hit: RB-MMDD-NNN
      if (/^RB-\d{4}-\d+$/.test(upper)) {
        const snap = await getDoc(doc(db, 'publicOrderLookups', upper));
        if (snap.exists()) {
          setResults([toSafeResult(snap.id, snap.data())]);
          return;
        }
        setResults([]);
        return;
      }

      // 2) Case-insensitive name lookup (prefix range on customerNameLower)
      const lower = trimmed.toLowerCase();
      const q = query(
        lookups,
        where('customerNameLower', '>=', lower),
        where('customerNameLower', '<=', `${lower}\uf8ff`),
        limit(5)
      );
      const snap = await getDocs(q);
      setResults(snap.docs.map((d) => toSafeResult(d.id, d.data())));
    } catch (err) {
      setError(err);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const clear = useCallback(() => {
    setResults([]);
    setHasSearched(false);
    setError(null);
  }, []);

  return { results, loading, hasSearched, error, search, clear };
}

function toSafeResult(id, d) {
  return {
    id,
    orderId: d.orderId || id,
    customerName: d.customerName || 'Customer',
    items: Array.isArray(d.items)
      ? d.items.map((item) => ({
          name: item.name || 'Item',
          qty: item.qty || 1,
          price: item.price || 0,
        }))
      : [],
    totalAmount: d.totalAmount || 0,
    paymentStatus: d.paymentStatus || 'Unpaid',
    orderStatus: d.orderStatus || 'Pending',
    spiceLevel: d.spiceLevel || 'Normal',
    createdAt: d.createdAt?.toDate?.() ?? d.createdAt ?? new Date(),
  };
}
