// Firestore rules tests. Run: npm run test:rules (starts the emulator).
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, test } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, setDoc, deleteDoc, query, where, limit } from 'firebase/firestore';

const ADMIN = 'admin-uid';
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
    await setDoc(doc(db, 'orders', 'o1'), { orderId: 'RB-1211-001', customerName: 'Test', totalAmount: 15000 });
    await setDoc(doc(db, 'menu', 'ricebowl'), { name: 'Ricebowl', price: 15000 });
    await setDoc(doc(db, 'publicOrderLookups', 'RB-1211-001'), { customerNameLower: 'test', totalAmount: 15000 });
  });
});

const as = (uid) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();

describe('admin allowlist', () => {
  test('listed admin reads and writes orders', async () => {
    const db = as(ADMIN);
    await assertSucceeds(getDoc(doc(db, 'orders', 'o1')));
    await assertSucceeds(setDoc(doc(db, 'orders', 'o2'), { customerName: 'B' }));
    await assertSucceeds(deleteDoc(doc(db, 'orders', 'o2')));
    await assertSucceeds(setDoc(doc(db, 'orderCounters', '2026-12-11'), { seq: 1 }));
  });

  test('any other signed-in user (public sign-up, Google customer) is NOT admin', async () => {
    const db = as('stranger');
    await assertFails(getDoc(doc(db, 'orders', 'o1')));
    await assertFails(getDocs(collection(db, 'orders')));
    await assertFails(setDoc(doc(db, 'orders', 'o1'), { totalAmount: 0 }));
    await assertFails(deleteDoc(doc(db, 'orders', 'o1')));
    await assertFails(setDoc(doc(db, 'orderCounters', '2026-12-11'), { seq: 99 }));
    await assertFails(setDoc(doc(db, 'menu', 'ricebowl'), { price: 1 }));
    await assertFails(setDoc(doc(db, 'publicOrderLookups', 'RB-1211-001'), { totalAmount: 0 }));
  });

  test('nobody can add themselves to the allowlist', async () => {
    await assertFails(setDoc(doc(as('stranger'), 'admins', 'stranger'), { role: 'owner' }));
    await assertFails(setDoc(doc(as(ADMIN), 'admins', 'stranger'), { role: 'owner' }));
  });

  test('admin can read own allowlist entry, others cannot list it', async () => {
    await assertSucceeds(getDoc(doc(as(ADMIN), 'admins', ADMIN)));
    await assertFails(getDocs(collection(as('stranger'), 'admins')));
  });
});

describe('public surfaces unchanged', () => {
  test('anyone reads the menu', async () => {
    await assertSucceeds(getDoc(doc(as(null), 'menu', 'ricebowl')));
  });

  test('public lookup by Ref # and by name prefix (max 5)', async () => {
    const db = as(null);
    await assertSucceeds(getDoc(doc(db, 'publicOrderLookups', 'RB-1211-001')));
    const lookups = collection(db, 'publicOrderLookups');
    await assertSucceeds(getDocs(query(lookups,
      where('customerNameLower', '>=', 'te'), where('customerNameLower', '<=', 'te'), limit(5))));
    await assertFails(getDocs(query(lookups, limit(50))));
  });

  test('anonymous visitor cannot read orders', async () => {
    await assertFails(getDoc(doc(as(null), 'orders', 'o1')));
  });
});
