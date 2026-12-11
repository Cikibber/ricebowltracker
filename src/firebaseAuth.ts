// Auth lives in its own module so the storefront bundle never loads it:
// only the lazily loaded admin routes import this file.
// initializeAuth without a popup/redirect resolver: admins sign in with email,
// so the apis.google.com iframe script (blocked by our CSP) is never loaded.
import { browserLocalPersistence, indexedDBLocalPersistence, initializeAuth } from 'firebase/auth';
import { app } from './firebase';

export const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
