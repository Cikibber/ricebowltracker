// Preview-only stand-ins: sample data, no Firebase.
export const db = {};
export function useMenu() {
  return {
    items: [
      { id: 'a', name: 'Ricebowl', description: 'Nasi hangat dengan lauk harian dan sambal.', price: 15000, category: 'Bowl', imagePath: '', isAvailable: true, sortOrder: 1 },
      { id: 'b', name: 'Lunch Catering', description: 'Nasi kotak makan siang untuk kantor.', price: 27000, category: 'Catering', imagePath: '/menu-images/missing.png', isAvailable: true, sortOrder: 2 },
    ],
    priceBook: {},
    loading: false,
    error: null,
  };
}
export function useStoreSettings() {
  return { settings: { isOpen: true, waNumber: '6281234567890', openHours: '', announcement: '' }, loading: false };
}
export async function fetchPublicOrder() {
  return {
    kind: 'found',
    order: {
      orderId: 'RB-261211-007', customerName: 'Budi S.', spiceLevel: 'Normal',
      items: [{ name: 'Ricebowl', qty: 2, price: 15000 }, { name: 'Lunch Catering', qty: 1, price: 27000 }],
      totalAmount: 57000, paymentStatus: 'Unpaid', orderStatus: 'Cooking', createdAt: new Date(),
    },
  };
}
