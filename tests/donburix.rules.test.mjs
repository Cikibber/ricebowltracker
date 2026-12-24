// DonburiX customer app rules. Run: npm run test:rules
// Each test mirrors the exact batch the Flutter app sends.
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  collection, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp,
  setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';

const ADMIN = 'admin-uid';
const ALICE = { uid: 'alice', email: 'alice@example.com' };
const BOB = { uid: 'bob', email: 'bob@example.com' };
// Rules only accept today's date in WIB (UTC+7).
const wib = new Date(Date.now() + 7 * 3600 * 1000);
const DAY = `${wib.getUTCFullYear()}${String(wib.getUTCMonth() + 1).padStart(2, '0')}${String(wib.getUTCDate()).padStart(2, '0')}`;
const google = (u) => ({ email: u.email, email_verified: true, firebase: { sign_in_provider: 'google.com' } });
let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-ricebowl',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'admins', ADMIN), { role: 'owner' });
    await setDoc(doc(db, 'ingredients', 'rice'), { name: 'Nasi putih', category: 'base', price: 6000, stock: 20 });
    await setDoc(doc(db, 'ingredients', 'chicken'), { name: 'Ayam teriyaki', category: 'protein', price: 14000, stock: 12 });
  });
});

const customer = (u, token = google(u)) => env.authenticatedContext(u.uid, token).firestore();
const admin = () => env.authenticatedContext(ADMIN, { email: 'owner@example.com' }).firestore();

function orderData(u, id, overrides = {}) {
  return {
    orderId: id,
    source: 'donburix',
    userId: u.uid,
    customerName: 'Alice',
    customerNameLower: 'alice',
    customerEmail: u.email,
    orderType: 'takeaway',
    items: [{ menuItemId: 'donburix-bowl', name: 'Bowl: Nasi putih, Ayam teriyaki', qty: 1, price: 20000, note: '' }],
    stockUse: { rice: 1, chicken: 1 },
    totalAmount: 20000,
    paymentStatus: 'Unpaid',
    orderStatus: 'Pending',
    spiceLevel: 'Normal',
    deliveryNotes: '',
    discountCode: null,
    estimatedMinutes: 10,
    arrived: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

// The checkout write: counter +1, order, stock down for each ingredient.
function checkout(db, u, { seq = 1, counterSeq = seq, prevSeq = seq - 1, order = {}, stock = { rice: 19, chicken: 11 }, uidOverride } = {}) {
  const id = `DX-${DAY}-${String(seq).padStart(3, '0')}`;
  const batch = writeBatch(db);
  if (prevSeq === 0) batch.set(doc(db, 'donburixCounters', DAY), { seq: counterSeq, lastOrderId: id, updatedAt: serverTimestamp() });
  else batch.update(doc(db, 'donburixCounters', DAY), { seq: counterSeq, lastOrderId: id, updatedAt: serverTimestamp() });
  batch.set(doc(db, 'orders', id), orderData(uidOverride ?? u, id, order));
  for (const [ing, value] of Object.entries(stock)) {
    batch.update(doc(db, 'ingredients', ing), { stock: value, lastOrderId: id });
  }
  return batch.commit();
}

async function seedOrder(u, id, overrides = {}) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'orders', id), { ...orderData(u, id), createdAt: new Date(), updatedAt: new Date(), ...overrides });
  });
}

describe('checkout', () => {
  test('first order of the day: counter, order and stock in one batch', async () => {
    await assertSucceeds(checkout(customer(ALICE), ALICE));
  });

  test('second order continues the sequence', async () => {
    await assertSucceeds(checkout(customer(ALICE), ALICE));
    await assertSucceeds(checkout(customer(BOB), BOB, { seq: 2, stock: { rice: 18, chicken: 10 } }));
  });

  test('cannot skip or reuse a number', async () => {
    await assertSucceeds(checkout(customer(ALICE), ALICE));
    await assertFails(checkout(customer(BOB), BOB, { seq: 3, prevSeq: 1, stock: { rice: 18 } }));
    await assertFails(checkout(customer(BOB), BOB, { seq: 1, prevSeq: 1, counterSeq: 1, stock: { rice: 18 } }));
  });

  test('a full 20-line order stays within the rules evaluation limit', async () => {
    const line = { menuItemId: 'donburix-bowl', name: 'Bowl: Nasi putih, Ayam', qty: 10, price: 20000, note: 'tanpa sambal' };
    await assertSucceeds(checkout(customer(ALICE), ALICE, { order: { items: Array(20).fill(line) } }));
    await assertFails(checkout(customer(BOB), BOB, { seq: 2, stock: { rice: 18, chicken: 10 }, order: { items: Array(21).fill(line) } }));
  });

  test('oversized or wrongly typed text is rejected', async () => {
    await assertFails(checkout(customer(ALICE), ALICE, { order: { deliveryNotes: 'x'.repeat(501) } }));
    await assertFails(checkout(customer(ALICE), ALICE, { order: { spiceLevel: 7 } }));
    await assertFails(checkout(customer(ALICE), ALICE, { order: { discountCode: 'x'.repeat(41) } }));
    await assertSucceeds(checkout(customer(ALICE), ALICE, { order: { deliveryNotes: 'x'.repeat(500), discountCode: 'HEMAT' } }));
  });

  test('order without the counter step is rejected', async () => {
    const id = `DX-${DAY}-001`;
    await assertFails(setDoc(doc(customer(ALICE), 'orders', id), orderData(ALICE, id)));
  });

  test('cannot place an order for someone else', async () => {
    await assertFails(checkout(customer(ALICE), ALICE, { uidOverride: BOB }));
  });

  test('cannot mark own order as paid or skip ahead in status', async () => {
    await assertFails(checkout(customer(ALICE), ALICE, { order: { paymentStatus: 'Paid' } }));
    await assertFails(checkout(customer(ALICE), ALICE, { order: { orderStatus: 'Delivered' } }));
  });

  test('cannot use the tracker RB series or extra fields', async () => {
    await assertFails(checkout(customer(ALICE), ALICE, { order: { orderId: 'RB-1211-001' } }));
    await assertFails(checkout(customer(ALICE), ALICE, { order: { adminNotes: 'x' } }));
  });

  test('stock cannot go negative or be drained without an order', async () => {
    await assertFails(checkout(customer(ALICE), ALICE, { stock: { rice: -1 } }));
    await assertFails(updateDoc(doc(customer(ALICE), 'ingredients', 'rice'), { stock: 0, lastOrderId: `DX-${DAY}-999` }));
  });

  test('signed-out visitor cannot order', async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(checkout(db, ALICE));
  });
});

describe('reading orders', () => {
  beforeEach(async () => {
    await seedOrder(ALICE, `DX-${DAY}-001`);
    await seedOrder(BOB, `DX-${DAY}-002`, { customerName: 'Bob', customerNameLower: 'bob' });
  });

  test('customer reads own order and lists own orders', async () => {
    const db = customer(ALICE);
    await assertSucceeds(getDoc(doc(db, 'orders', `DX-${DAY}-001`)));
    await assertSucceeds(getDocs(query(collection(db, 'orders'), where('userId', '==', ALICE.uid), orderBy('createdAt', 'desc'), limit(50))));
  });

  test('customer cannot read or list other people\'s orders', async () => {
    const db = customer(ALICE);
    await assertFails(getDoc(doc(db, 'orders', `DX-${DAY}-002`)));
    await assertFails(getDocs(query(collection(db, 'orders'), limit(50))));
    await assertFails(getDocs(query(collection(db, 'orders'), where('source', '==', 'donburix'))));
  });

  test('admin (kitchen) lists all DonburiX orders', async () => {
    await assertSucceeds(getDocs(query(collection(admin(), 'orders'), where('source', '==', 'donburix'), orderBy('createdAt', 'desc'), limit(50))));
  });
});

describe('cancel, arrive, kitchen', () => {
  const id = `DX-${DAY}-001`;
  beforeEach(() => seedOrder(ALICE, id));

  test('customer cancels own Pending order and gets stock back', async () => {
    const db = customer(ALICE);
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', id), { orderStatus: 'Cancelled', updatedAt: serverTimestamp() });
    batch.update(doc(db, 'ingredients', 'rice'), { stock: 21, lastOrderId: id });
    batch.update(doc(db, 'ingredients', 'chicken'), { stock: 13, lastOrderId: id });
    await assertSucceeds(batch.commit());
  });

  test('customer cannot cancel an order that is already paid', async () => {
    const id = `DX-${DAY}-001`;
    await seedOrder(ALICE, id, { paymentStatus: 'Paid' });
    await assertFails(updateDoc(doc(customer(ALICE), 'orders', id), { orderStatus: 'Cancelled', updatedAt: serverTimestamp() }));
  });

  test('stock cannot be raised without cancelling', async () => {
    await assertFails(updateDoc(doc(customer(ALICE), 'ingredients', 'rice'), { stock: 30, lastOrderId: id }));
  });

  test('cannot cancel someone else\'s order or one already cooking', async () => {
    await assertFails(updateDoc(doc(customer(BOB), 'orders', id), { orderStatus: 'Cancelled', updatedAt: serverTimestamp() }));
    await seedOrder(ALICE, id, { orderStatus: 'Cooking' });
    await assertFails(updateDoc(doc(customer(ALICE), 'orders', id), { orderStatus: 'Cancelled', updatedAt: serverTimestamp() }));
  });

  test('takeaway customer marks arrived; status stays Pending for the kitchen', async () => {
    await assertSucceeds(updateDoc(doc(customer(ALICE), 'orders', id), { arrived: true, updatedAt: serverTimestamp() }));
  });

  test('arrive cannot move the order into Cooking (review #3)', async () => {
    await assertFails(updateDoc(doc(customer(ALICE), 'orders', id), { arrived: true, orderStatus: 'Cooking', updatedAt: serverTimestamp() }));
  });

  test('dine-in order cannot use arrive', async () => {
    await seedOrder(ALICE, id, { orderType: 'dineIn' });
    await assertFails(updateDoc(doc(customer(ALICE), 'orders', id), { arrived: true, updatedAt: serverTimestamp() }));
  });

  test('customer cannot advance status or change the total', async () => {
    const db = customer(ALICE);
    await assertFails(updateDoc(doc(db, 'orders', id), { orderStatus: 'Ready', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(db, 'orders', id), { totalAmount: 1, updatedAt: serverTimestamp() }));
  });

  test('admin advances status and restocks', async () => {
    const db = admin();
    await assertSucceeds(updateDoc(doc(db, 'orders', id), { orderStatus: 'Cooking', updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(db, 'ingredients', 'rice'), { stock: 40 }));
  });

  test('customer cannot edit the catalogue', async () => {
    await assertFails(updateDoc(doc(customer(ALICE), 'ingredients', 'rice'), { price: 1 }));
    await assertFails(setDoc(doc(customer(ALICE), 'ingredients', 'free'), { name: 'Free', price: 0, stock: 99 }));
  });
});

describe('security review hardening', () => {
  test('#1 password (email sign-up) account cannot order', async () => {
    const db = customer(ALICE, { email: ALICE.email, email_verified: true, firebase: { sign_in_provider: 'password' } });
    await assertFails(checkout(db, ALICE));
  });

  test('#1 unverified email cannot order', async () => {
    const db = customer(ALICE, { email: ALICE.email, email_verified: false, firebase: { sign_in_provider: 'google.com' } });
    await assertFails(checkout(db, ALICE));
  });

  test('#1 counter for another day is rejected', async () => {
    const db = customer(ALICE);
    const id = 'DX-20991231-001';
    const batch = writeBatch(db);
    batch.set(doc(db, 'donburixCounters', '20991231'), { seq: 1, lastOrderId: id, updatedAt: serverTimestamp() });
    batch.set(doc(db, 'orders', id), orderData(ALICE, id));
    batch.update(doc(db, 'ingredients', 'rice'), { stock: 19, lastOrderId: id });
    batch.update(doc(db, 'ingredients', 'chicken'), { stock: 11, lastOrderId: id });
    await assertFails(batch.commit());
  });

  test('#2 reservation must equal stockUse exactly', async () => {
    await assertFails(checkout(customer(ALICE), ALICE, { stock: { rice: 10, chicken: 11 } }));
  });

  test('#2 reservation of an ingredient not in stockUse is rejected', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'ingredients', 'egg'), { name: 'Telur', category: 'addon', price: 3000, stock: 10 });
    });
    await assertFails(checkout(customer(ALICE), ALICE, { stock: { rice: 19, chicken: 11, egg: 9 } }));
  });

  test('#2 cancel releases exactly stockUse, not more', async () => {
    const id = `DX-${DAY}-001`;
    await seedOrder(ALICE, id);
    const db = customer(ALICE);
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', id), { orderStatus: 'Cancelled', updatedAt: serverTimestamp() });
    batch.update(doc(db, 'ingredients', 'rice'), { stock: 70, lastOrderId: id });
    await assertFails(batch.commit());
  });

  test('#2 release cannot push stock above maxStock', async () => {
    const id = `DX-${DAY}-001`;
    await seedOrder(ALICE, id);
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'ingredients', 'rice'), { name: 'Nasi putih', category: 'base', price: 6000, stock: 20, maxStock: 20 });
    });
    const db = customer(ALICE);
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', id), { orderStatus: 'Cancelled', updatedAt: serverTimestamp() });
    batch.update(doc(db, 'ingredients', 'rice'), { stock: 21, lastOrderId: id });
    await assertFails(batch.commit());
  });
});

describe('tracker admin flow unchanged', () => {
  test('admin still creates RB orders with the RB counter', async () => {
    const db = admin();
    const batch = writeBatch(db);
    batch.set(doc(db, 'orderCounters', '2026-12-11'), { seq: 1 });
    batch.set(doc(db, 'orders', 'auto-1'), { orderId: 'RB-1211-001', customerName: 'Walk-in', totalAmount: 15000 });
    batch.set(doc(db, 'publicOrderLookups', 'RB-1211-001'), { orderId: 'RB-1211-001' });
    await assertSucceeds(batch.commit());
  });
});
