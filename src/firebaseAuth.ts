// Auth lives in its own module so the storefront bundle never loads it:
// only the lazily loaded admin routes import this file.
// initializeAuth without a popup/redirect resolver: admins sign in with email,
// so the apis.google.com iframe script (blocked by our CSP) is never loaded.
import { browserLocalPersistence, indexedDBLocalPersistence, initializeAuth, connectAuthEmulator } from 'firebase/auth';
import { app, isLocal } from './firebase';

export const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
// The literal DEV check lets the bundler drop this from production builds.
if (import.meta.env.DEV && isLocal) connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
