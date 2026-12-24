// Sample data for `npm run dev:local`. Refuses to run anywhere but the emulators.
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  console.error('Local emulators only. Start with: npm run emulators');
  process.exit(1);
}
initializeApp({ projectId: 'demo-ricebowl' });
const db = getFirestore();
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const EMAIL = 'owner@example.com';
const PASSWORD = 'ricebowl-local';

const owner = await getAuth().createUser({ email: EMAIL, password: PASSWORD });
await db.doc(`admins/${owner.uid}`).set({ role: 'owner' });
await db.doc('settings/store').set({ isOpen: true, waNumber: '6281200000000', openHours: 'Senin-Sabtu, 10.00-20.00', announcement: '' });

const MENU = {
  ricebowl: { name: 'Ricebowl', price: 15000, category: 'Rice Bowl', imagePath: '/menu/ricebowl.webp', sortOrder: 1 },
  'lunch-catering': { name: 'Lunch Catering', price: 27000, category: 'Catering', imagePath: '/menu/lunch-catering.webp', sortOrder: 2 },
};
for (const [id, m] of Object.entries(MENU)) await db.doc(`menu/${id}`).set({ ...m, description: '', isAvailable: true });
await db.doc('ingredients/rice').set({ name: 'Nasi putih', category: 'base', price: 6000, stock: 20, maxStock: 30 });

const NAMES = ['Budi Santoso', 'Sari Dewi', 'Tono Wijaya', 'Rina Kusuma'];
/** [age in ms, status, payment, menu id, qty] */
const SAMPLES = [
  [0.2 * HOUR, 'Pending', 'Unpaid', 'ricebowl', 2],
  [0.4 * HOUR, 'Cooking', 'Paid', 'lunch-catering', 3],
  [0.6 * HOUR, 'Ready', 'Unpaid', 'ricebowl', 1],
  [0.8 * HOUR, 'Delivered', 'Unpaid', 'lunch-catering', 5],
  [1 * DAY + HOUR, 'Ready', 'Unpaid', 'ricebowl', 4],
  [2 * DAY, 'Delivered', 'Paid', 'lunch-catering', 10],
  [8 * DAY, 'Delivered', 'Paid', 'ricebowl', 6],
  [45 * DAY, 'Delivered', 'Unpaid', 'lunch-catering', 8],
];
for (const [i, [age, orderStatus, paymentStatus, menuItemId, qty]] of SAMPLES.entries()) {
  const at = new Date(Date.now() - age);
  const wib = new Date(at.getTime() + 7 * HOUR).toISOString();
  const orderId = `RB-${wib.slice(2, 10).replaceAll('-', '')}-${String(901 + i)}`;
  const lookupKey = `${orderId}-DEMQCDE${2 + i}`;
  const customerName = NAMES[i % NAMES.length];
  const { name, price } = MENU[menuItemId];
  const shared = { orderId, items: [{ menuItemId, name, qty, price }], totalAmount: qty * price, orderStatus, paymentStatus, spiceLevel: 'Normal', createdAt: Timestamp.fromDate(at) };
  await db.collection('orders').add({
    ...shared, source: 'tracker', userId: '', customerName, customerNameLower: customerName.toLowerCase(), customerPhone: '6281200000000',
    subtotal: qty * price, adjustment: 0, adjustmentNote: '', deliveryNotes: '', lookupKey, paidAt: paymentStatus === 'Paid' ? shared.createdAt : null,
  });
  await db.doc(`publicOrderLookups/${lookupKey}`).set({ ...shared, customerName: customerName.replace(/ (.).*/, ' $1.') });
}
console.log(`Seeded. Sign in at http://localhost:5173/admin with ${EMAIL} / ${PASSWORD}`);
