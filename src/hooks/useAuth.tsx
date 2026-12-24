import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { auth } from '../firebaseAuth';
import { COLLECTIONS } from '../shared/constants';

interface AuthState {
  user: User | null;
  /** True only when the uid is on the /admins allowlist (same check as the rules). */
  isAdmin: boolean;
  loading: boolean;
  /** The allowlist could not be read (bad signal): unknown, which is not the same as "not an admin". */
  hasCheckFailed: boolean;
  retryCheck: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  const [hasCheckFailed, setHasCheckFailed] = useState(false);
  const latest = useRef(0);

  const checkAccess = useCallback(async (next: User | null) => {
    const call = ++latest.current; // ignore an older allowlist read that resolves late
    setLoading(true);
    setUser(next);
    setHasCheckFailed(false);
    if (!next) {
      setIsAdmin(false);
      setLoading(false);
      return;
    }
    try {
      const entry = await getDoc(doc(db, COLLECTIONS.ADMINS, next.uid));
      if (call === latest.current) setIsAdmin(entry.exists());
    } catch (err) {
      console.error('Admin check failed', err);
      if (call !== latest.current) return;
      setIsAdmin(false);
      setHasCheckFailed(true);
    } finally {
      if (call === latest.current) setLoading(false);
    }
  }, []);

  useEffect(() => onAuthStateChanged(auth, checkAccess), [checkAccess]);

  const value = useMemo<AuthState>(
    () => ({
      user,
      isAdmin,
      loading,
      hasCheckFailed,
      retryCheck: () => checkAccess(user),
      login: async (email, password) => {
        await signInWithEmailAndPassword(auth, email, password);
      },
      logout: () => signOut(auth),
    }),
    [user, isAdmin, loading, hasCheckFailed, checkAccess],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
