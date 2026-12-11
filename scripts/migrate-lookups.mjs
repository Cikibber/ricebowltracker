// One-time migration to the new public lookup scheme:
//   - every tracker (RB-) order gets a random 8-char `lookupCode`
//   - lookup doc moves from `<orderId>` to `<orderId>-<code>` with a masked name
//   - DonburiX (DX-) orders are skipped: the app reads them directly
//   - old name-searchable lookup docs are deleted
// Dry run by default. Add --apply to write.
//   node scripts/migrate-lookups.mjs [--apply]
import { createInterface } from 'node:readline/promises';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { app } from './_admin.mjs';

const APPLY = process.argv.includes('--apply');
const db = getFirestore();

// Mirrors generateLookupCode / LOOKUP_KEY_PATTERN in src/shared/orderId.ts.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
const maskName = (name) => {
  const w = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!w.length) return 'Pelanggan';
  const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1).toLowerCase();
  return w.length > 1 ? `${cap(w[0])} ${w.at(-1).charAt(0).toUpperCase()}.` : cap(w[0]);
};

const projectId = app.options.projectId ?? process.env.GCLOUD_PROJECT ?? '(from credentials)';
console.log(`Target project: ${projectId}`);
if (APPLY) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(`Type the project id to confirm writes to "${projectId}": `);
  rl.close();
  if (answer.trim() !== projectId) {
    console.error('Confirmation did not match. Aborting.');
    process.exit(1);
  }
}

const orders = await db.collection('orders').get();
const oldLookups = await db.collection('publicOrderLookups').get();
console.log(`${orders.size} orders, ${oldLookups.size} existing lookup docs. ${APPLY ? 'APPLYING' : 'DRY RUN'}`);

const NEW_KEY = /^RB-([0-9]{4}|[0-9]{6})-[0-9]{3,5}-[A-HJKMNP-Z2-9]{8}$/;
const writer = db.bulkWriter();
let migrated = 0;
for (const snap of orders.docs) {
  const o = snap.data();
  if (!/^RB-/.test(o.orderId ?? '')) continue;
  const code = o.lookupCode && NEW_KEY.test(`${o.orderId}-${o.lookupCode}`) ? o.lookupCode : newCode();
  const key = `${o.orderId}-${code}`;
  migrated += 1;
  if (!APPLY) continue;
  writer.update(snap.ref, { lookupCode: code, lookupKey: key });
  writer.set(db.doc(`publicOrderLookups/${key}`), {
    orderId: o.orderId,
    customerName: maskName(o.customerName),
    items: (o.items ?? []).map(({ name, qty, price }) => ({ name, qty, price })),
    totalAmount: o.totalAmount ?? 0,
    paymentStatus: o.paymentStatus ?? 'Unpaid',
    orderStatus: o.orderStatus ?? 'Pending',
    spiceLevel: o.spiceLevel ?? 'Normal',
    createdAt: o.createdAt ?? FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
}

// Remove legacy docs: id without code, or still carrying the searchable lowercase name.
const legacy = oldLookups.docs.filter((d) => !NEW_KEY.test(d.id) || d.data().customerNameLower);
if (APPLY) legacy.forEach((d) => writer.delete(d.ref));
await writer.close();
console.log(`${APPLY ? 'Migrated' : 'Would migrate'} ${migrated} orders; ${APPLY ? 'deleted' : 'would delete'} ${legacy.length} legacy lookup docs.`);
