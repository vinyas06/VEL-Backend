import dotenv from 'dotenv';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { readFileSync } from 'fs';
import { join } from 'path';

dotenv.config();

const [emailArg, roleArg = 'main_admin', companyArg = 'vel', usernameArg] = process.argv.slice(2);
const email = String(emailArg || '').trim().toLowerCase();
const role = String(roleArg).trim().toLowerCase();
const companyKey = String(companyArg).trim().toLowerCase();
const allowedRoles = new Set(['main_admin', 'admin', 'staff', 'operations']);

if (!email || !email.includes('@') || !allowedRoles.has(role)) {
  console.error('Usage: npm run admin:grant -- <email> [main_admin|admin|staff|operations] [companyKey] [username]');
  process.exit(1);
}

let serviceAccount = null;
if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
  serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
} else {
  try {
    serviceAccount = JSON.parse(readFileSync(join(process.cwd(), 'service-account.json'), 'utf8'));
  } catch {
    // Application Default Credentials may be available in the environment.
  }
}

initializeApp(serviceAccount
  ? { credential: cert(serviceAccount) }
  : undefined);

const authUser = await getAuth().getUserByEmail(email);
if (authUser.disabled) {
  throw new Error('The Firebase Authentication user is disabled.');
}

const db = getFirestore();
const docId = `${companyKey}__${email}`;
const userRef = db.collection('portal_users').doc(docId);
const existing = await userRef.get();
const existingData = existing.data() || {};
const username = String(usernameArg || existingData.username || email.split('@')[0])
  .trim()
  .toLowerCase();

await userRef.set({
  ...existingData,
  name: existingData.name || authUser.displayName || email,
  username,
  email,
  firebaseUid: authUser.uid,
  authProvider: authUser.providerData[0]?.providerId || 'firebase',
  companyKey,
  companyName: existingData.companyName || 'Veerashaiva Express Logistics',
  role,
  roleLabel: role === 'main_admin' ? 'Main Admin' : role,
  status: 'approved',
  updatedAt: new Date().toISOString(),
  createdAt: existingData.createdAt || new Date().toISOString(),
  passwordHash: FieldValue.delete(),
}, { merge: true });

await getAuth().setCustomUserClaims(authUser.uid, {
  ...(authUser.customClaims || {}),
  portalRole: role,
  companyKey,
});

console.log(`Granted ${role} access to ${email} for ${companyKey}.`);
process.exit(0);
