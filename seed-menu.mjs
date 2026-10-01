import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc, serverTimestamp } from 'firebase/firestore';

// Load config from environment — never hardcode keys in source.
// Copy .env.example to .env and fill values, then run:
//   FIREBASE_API_KEY=... FIREBASE_AUTH_DOMAIN=... FIREBASE_PROJECT_ID=... \
//   FIREBASE_STORAGE_BUCKET=... FIREBASE_MESSAGING_SENDER_ID=... FIREBASE_APP_ID=... \
//   node seed-menu.mjs
const required = ['FIREBASE_API_KEY', 'FIREBASE_PROJECT_ID', 'FIREBASE_APP_ID'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length > 0) {
  console.error(`Missing env vars: ${missing.join(', ')}. Aborting seed.`);
  process.exit(1);
}

const firebaseConfig = {
  apiKey: process.env.FIREBASE_API_KEY,
  authDomain: process.env.FIREBASE_AUTH_DOMAIN,
  projectId: process.env.FIREBASE_PROJECT_ID,
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const menuItems = [
  {
    id: 'ricebowl',
    name: 'Ricebowl',
    description: 'Nasi hangat pulen dengan lauk ayam suwir berbumbu rempah pilihan, telur dadar lembut, acar timun-wortel segar, dan sambal ulek khas buatan sendiri. Porsi pas untuk makan siang yang mengenyangkan dan penuh cita rasa nusantara.',
    price: 15000,
    category: 'Rice Bowl',
    isAvailable: true,
    imagePath: '/ricebowl.png',
  },
  {
    id: 'breakfast-catering',
    name: 'Breakfast Catering',
    description: 'Paket katering sarapan lengkap — nasi uduk gurih, lauk pilihan (ayam goreng/rendang), tempe orek, sambal, dan kerupuk renyah. Cocok untuk rapat pagi, seminar, dan acara kantor. Dikemas rapi dalam box individual yang higienis.',
    price: 22000,
    category: 'Catering',
    isAvailable: true,
    imagePath: '/breakfast-catering.png',
  },
  {
    id: 'lunch-catering',
    name: 'Lunch Catering',
    description: 'Paket makan siang bergizi premium — nasi putih, protein pilihan (ayam bakar/ikan), sayur segar, buah potong, dan sambal matah. Ideal untuk katering harian kantor, arisan, dan event besar. Disajikan dalam kemasan eksklusif.',
    price: 27000,
    category: 'Catering',
    isAvailable: true,
    imagePath: '/lunch-catering.png',
  },
];

async function seed() {
  for (const { id, ...data } of menuItems) {
    const ref = doc(db, 'menu', id);
    await setDoc(ref, {
      ...data,
      createdAt: serverTimestamp(),
    });
    console.log(`  Added: ${data.name} — Rp ${data.price.toLocaleString('id-ID')}  (ID: ${id})`);
  }
  console.log('\n  All 3 menu items seeded!\n');
  process.exit(0);
}

seed().catch((err) => {
  console.error('Error seeding menu:', err);
  process.exit(1);
});
