// Shared Admin SDK bootstrap for one-off ops scripts.
// Auth: set GOOGLE_APPLICATION_CREDENTIALS to a service-account JSON path
// (Firebase Console > Project settings > Service accounts). Never commit that file.
import { initializeApp, applicationDefault } from 'firebase-admin/app';

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS && !process.env.FIRESTORE_EMULATOR_HOST) {
  console.error('Set GOOGLE_APPLICATION_CREDENTIALS (service account JSON) or FIRESTORE_EMULATOR_HOST.');
  process.exit(1);
}

export const app = initializeApp({
  credential: applicationDefault(),
  projectId: process.env.FIREBASE_PROJECT_ID,
});
