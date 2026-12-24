import { initializeApp } from 'firebase/app';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';

const env = import.meta.env;

const required = ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_APP_ID'] as const;
const missing = required.filter((k) => !env[k]);
if (missing.length > 0) {
  throw new Error(`Missing Firebase config: ${missing.join(', ')}. Copy .env.example to .env.`);
}

export const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
});

// App Check throttles scripted abuse of public reads (free on Spark).
// Off until a reCAPTCHA Enterprise site key is configured; enforce it in the
// console only after both web and the DonburiX app send tokens.
const siteKey = env.VITE_RECAPTCHA_ENTERPRISE_KEY;
if (siteKey) {
  // Loaded only when configured, so it stays out of the storefront bundle otherwise.
  import('firebase/app-check')
    .then(({ initializeAppCheck, ReCaptchaEnterpriseProvider }) =>
      initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(siteKey), isTokenAutoRefreshEnabled: true }),
    )
    .catch((err: unknown) => console.error('App Check init failed', err));
}

export const db = getFirestore(app);

/** `npm run dev:local`: local emulators instead of the live shop. Compiled out of production builds. */
export const isLocal = import.meta.env.DEV && import.meta.env.MODE === 'emulator';
if (import.meta.env.DEV && isLocal) connectFirestoreEmulator(db, '127.0.0.1', 8080);
