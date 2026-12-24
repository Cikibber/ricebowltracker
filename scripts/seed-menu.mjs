// Seeds the menu with the Admin SDK (client writes now need the admin claim).
//   GOOGLE_APPLICATION_CREDENTIALS=~/ricebowl-key.json node scripts/seed-menu.mjs
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import './_admin.mjs';

const db = getFirestore();
const menuItems = [
  {
    id: 'ricebowl',
    name: 'Ricebowl',
    description: 'Nasi hangat pulen dengan ayam suwir berbumbu rempah, telur dadar, acar timun-wortel, dan sambal ulek buatan sendiri.',
    price: 15000,
    category: 'Rice Bowl',
    isAvailable: true,
    imagePath: '/menu/ricebowl.webp',
    sortOrder: 1,
  },
  {
    id: 'lunch-catering',
    name: 'Lunch Catering',
    description: 'Paket makan siang: nasi putih, protein pilihan (ayam bakar/ikan), sayur, buah potong, dan sambal matah. Untuk kantor, arisan, dan acara.',
    price: 27000,
    category: 'Catering',
    isAvailable: true,
    imagePath: '/menu/lunch-catering.webp',
    sortOrder: 2,
  },
];

for (const { id, ...data } of menuItems) {
  await db.doc(`menu/${id}`).set({ ...data, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  console.log(`Seeded ${data.name}: Rp ${data.price.toLocaleString('id-ID')}`);
}
