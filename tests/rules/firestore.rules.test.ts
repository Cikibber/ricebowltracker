import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query, where, limit } from 'firebase/firestore';

let env: RulesTestEnvironment;

const asAnon = () => env.unauthenticatedContext().firestore();
const asCustomer = (uid = 'cust1') => env.authenticatedContext(uid).firestore();
// Admin = uid listed in /admins (allowlist, seeded below). No custom claims.
const asAdmin = () => env.authenticatedContext('owner').firestore();

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-ricebowl',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'admins/owner'), { role: 'owner' });
    await setDoc(doc(db, 'menu/ricebowl'), { name: 'Ricebowl', price: 15000, isAvailable: true });
    await setDoc(doc(db, 'orders/o1'), { orderId: 'RB-261211-001', userId: 'cust1', totalAmount: 15000 });
    await setDoc(doc(db, 'orders/o2'), { orderId: 'RB-261211-002', userId: 'cust2', totalAmount: 27000 });
    await setDoc(doc(db, 'orderCounters/2026-12-11'), { seq: 2 });
    await setDoc(doc(db, 'publicOrderLookups/RB-261211-001-K7QM2PXA'), { orderId: 'RB-261211-001', customerName: 'Budi S.' });
    await setDoc(doc(db, 'settings/store'), { isOpen: true });
    await setDoc(doc(db, 'users/cust1'), { name: 'Budi', phone: '6281' });
  });
});

describe('admin allowlist is required for admin access (C1)', () => {
  it('a signed-in customer cannot read all orders', async () => {
    await assertFails(getDocs(collection(asCustomer(), 'orders')));
  });

  it('a signed-in customer cannot create, edit, or delete orders directly', async () => {
    const db = asCustomer();
    await assertFails(setDoc(doc(db, 'orders/new'), { userId: 'cust1', totalAmount: 1 }));
    await assertFails(updateDoc(doc(db, 'orders/o1'), { paymentStatus: 'Paid' }));
    await assertFails(deleteDoc(doc(db, 'orders/o1')));
  });

  it('a signed-in customer cannot write menu, counters, settings, or lookups', async () => {
    const db = asCustomer();
    await assertFails(updateDoc(doc(db, 'menu/ricebowl'), { price: 1 }));
    await assertFails(setDoc(doc(db, 'orderCounters/2026-12-11'), { seq: 99 }));
    await assertFails(getDoc(doc(db, 'orderCounters/2026-12-11')));
    await assertFails(setDoc(doc(db, 'settings/store'), { isOpen: false }));
    await assertFails(setDoc(doc(db, 'publicOrderLookups/RB-261211-009-AAAAAAAA'), { x: 1 }));
  });

  it('admin can read and write everything it needs', async () => {
    const db = asAdmin();
    await assertSucceeds(getDocs(collection(db, 'orders')));
    await assertSucceeds(updateDoc(doc(db, 'orders/o1'), { paymentStatus: 'Paid' }));
    await assertSucceeds(updateDoc(doc(db, 'menu/ricebowl'), { price: 16000 }));
    await assertSucceeds(setDoc(doc(db, 'orderCounters/2026-12-11'), { seq: 3 }));
    await assertSucceeds(setDoc(doc(db, 'settings/store'), { isOpen: false }));
    await assertSucceeds(setDoc(doc(db, 'orders/o1/events/e1'), { type: 'status' }));
    await assertSucceeds(deleteDoc(doc(db, 'publicOrderLookups/RB-261211-001-K7QM2PXA')));
  });
});

describe('admin allowlist itself', () => {
  it('nobody can add themselves to the allowlist', async () => {
    await assertFails(setDoc(doc(asCustomer('cust1'), 'admins/cust1'), { role: 'owner' }));
    await assertFails(setDoc(doc(asAdmin(), 'admins/cust1'), { role: 'owner' }));
  });

  it('admin reads own entry; nobody lists the allowlist', async () => {
    await assertSucceeds(getDoc(doc(asAdmin(), 'admins/owner')));
    await assertFails(getDoc(doc(asCustomer('cust1'), 'admins/owner')));
    await assertFails(getDocs(collection(asAdmin(), 'admins')));
  });
});

describe('customers see only their own orders (mobile app)', () => {
  it('can get own order and query own orders', async () => {
    const db = asCustomer('cust1');
    await assertSucceeds(getDoc(doc(db, 'orders/o1')));
    await assertSucceeds(getDocs(query(collection(db, 'orders'), where('userId', '==', 'cust1'), limit(20))));
  });

  it('cannot get or query someone else\'s orders', async () => {
    const db = asCustomer('cust1');
    await assertFails(getDoc(doc(db, 'orders/o2')));
    await assertFails(getDocs(query(collection(db, 'orders'), where('userId', '==', 'cust2'))));
  });

  it('cannot read order audit events', async () => {
    await assertFails(getDocs(collection(asCustomer('cust1'), 'orders/o1/events')));
  });
});

describe('public order lookup (C4)', () => {
  it('anyone can get a lookup by full Ref # + code', async () => {
    await assertSucceeds(getDoc(doc(asAnon(), 'publicOrderLookups/RB-261211-001-K7QM2PXA')));
  });

  it('rejects malformed keys and Ref # without code', async () => {
    await assertFails(getDoc(doc(asAnon(), 'publicOrderLookups/RB-261211-001')));
    await assertFails(getDoc(doc(asAnon(), 'publicOrderLookups/anything')));
    await assertFails(getDoc(doc(asAnon(), 'publicOrderLookups/RB-261211-001-6222'))); // old 4-digit code
  });

  it('nobody but admin can list (no name enumeration)', async () => {
    await assertFails(getDocs(query(collection(asAnon(), 'publicOrderLookups'), limit(5))));
    await assertFails(
      getDocs(query(collection(asAnon(), 'publicOrderLookups'), where('customerNameLower', '>=', 'bud'), limit(5))),
    );
  });
});

describe('menu, settings, users', () => {
  it('menu and store settings are publicly readable', async () => {
    await assertSucceeds(getDoc(doc(asAnon(), 'menu/ricebowl')));
    await assertSucceeds(getDoc(doc(asAnon(), 'settings/store')));
    await assertFails(updateDoc(doc(asAnon(), 'menu/ricebowl'), { price: 1 }));
  });

  it('customer manages own profile with allowed fields only', async () => {
    const db = asCustomer('cust1');
    await assertSucceeds(getDoc(doc(db, 'users/cust1')));
    await assertSucceeds(setDoc(doc(db, 'users/cust1'), { name: 'Budi', phone: '6281', fcmTokens: ['t'] }));
    await assertFails(setDoc(doc(db, 'users/cust1'), { name: 'Budi', admin: true }));
    await assertFails(setDoc(doc(db, 'users/cust1'), { address: 'x'.repeat(301) }));
    await assertFails(setDoc(doc(db, 'users/cust1'), { fcmTokens: Array.from({ length: 11 }, (_, i) => `t${i}`) }));
    await assertFails(setDoc(doc(db, 'users/cust1'), { name: 42 }));
    await assertFails(getDoc(doc(db, 'users/cust2')));
    await assertFails(setDoc(doc(db, 'users/cust2'), { name: 'x' }));
  });

  it('anonymous cannot read user profiles', async () => {
    await assertFails(getDoc(doc(asAnon(), 'users/cust1')));
  });
});
