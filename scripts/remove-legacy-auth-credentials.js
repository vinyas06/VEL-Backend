import { cert, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import dotenv from 'dotenv';
import { readFileSync } from 'fs';
import { join } from 'path';

dotenv.config();

const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
  ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
  : JSON.parse(readFileSync(join(process.cwd(), 'service-account.json'), 'utf8'));

initializeApp({ credential: cert(serviceAccount) });

const db = getFirestore();
const credentialFields = ['password', 'passwordHash', 'driverLoginId'];
const affected = [];

for (const collectionName of ['drivers', 'portal_users']) {
  const snapshot = await db.collection(collectionName).get();
  for (const doc of snapshot.docs) {
    const data = doc.data();
    const fields = credentialFields.filter((field) => data[field] !== undefined);
    if (fields.length > 0) affected.push({ collectionName, doc, data, fields });
  }
}

const unmappedDrivers = affected.filter(
  ({ collectionName, data }) =>
    collectionName === 'drivers' && !String(data.email || '').includes('@'),
);
if (unmappedDrivers.length > 0) {
  console.error(
    `Stopped: ${unmappedDrivers.length} driver record(s) with legacy credentials have no Google email. ` +
      'Add each driver\'s Google email before deleting their credential fields.',
  );
  process.exit(1);
}

if (process.env.CONFIRM_DELETE_LEGACY_CREDENTIALS !== 'true') {
  console.log(
    `Dry run: ${affected.length} record(s) would have legacy credential fields removed. ` +
      'Run again with CONFIRM_DELETE_LEGACY_CREDENTIALS=true to apply.',
  );
  process.exit(0);
}

let batch = db.batch();
let operations = 0;
let removed = 0;
for (const { doc, fields } of affected) {
  batch.update(
    doc.ref,
    Object.fromEntries(fields.map((field) => [field, FieldValue.delete()])),
  );
  operations += 1;
  removed += fields.length;
  if (operations === 450) {
    await batch.commit();
    batch = db.batch();
    operations = 0;
  }
}
if (operations > 0) await batch.commit();

console.log(`Removed ${removed} legacy credential field(s) from ${affected.length} record(s).`);
