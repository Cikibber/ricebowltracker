import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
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
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let latest = 0;
    return onAuthStateChanged(auth, async (next) => {
        const call = ++latest; // ignore an older allowlist read that resolves late
        setLoading(true);
        setUser(next);
        if (!next) {
          setIsAdmin(false);
          setLoading(false);
          return;
        }
        try {
          const entry = await getDoc(doc(db, COLLECTIONS.ADMINS, next.uid));
          if (call === latest) setIsAdmin(entry.exists());
        } catch (err) {
          console.error('Admin check failed', err);
          if (call === latest) setIsAdmin(false);
        } finally {
          if (call === latest) setLoading(false);
        }
      });
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      isAdmin,
      loading,
      login: async (email, password) => {
        await signInWithEmailAndPassword(auth, email, password);
      },
      logout: () => signOut(auth),
    }),
    [user, isAdmin, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
