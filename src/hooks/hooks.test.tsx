import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// ── Firestore / Auth fakes ──────────────────────────────────────────────
type SnapCb = (snap: unknown) => void;
type ErrCb = (err: Error) => void;
const listeners: Array<{ next: SnapCb; error: ErrCb }> = [];

vi.mock('../firebase', () => ({ db: {} }));
vi.mock('../firebaseAuth', () => ({ auth: {} }));

vi.mock('firebase/firestore', () => ({
  collection: (_db: unknown, path: string) => ({ path }),
  doc: (_db: unknown, ...path: string[]) => ({ path: path.join('/') }),
  query: (ref: { path: string }) => ref,
  where: () => ({}),
  orderBy: () => ({}),
  limit: () => ({}),
  startAfter: () => ({}),
  serverTimestamp: () => 'ts',
  Timestamp: class {},
  onSnapshot: (_target: unknown, next: SnapCb, error: ErrCb) => {
    listeners.push({ next, error });
    return () => undefined;
  },
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  addDoc: vi.fn(async () => ({ id: 'new-id' })),
  updateDoc: vi.fn(async () => undefined),
  setDoc: vi.fn(async () => undefined),
}));

let authCb: ((u: unknown) => void) | null = null;
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (_auth: unknown, cb: (u: unknown) => void) => {
    authCb = cb;
    return () => undefined;
  },
  signInWithEmailAndPassword: vi.fn(async () => undefined),
  signOut: vi.fn(async () => undefined),
}));

const firestore = await import('firebase/firestore');
const authLib = await import('firebase/auth');
const { useMenu, addMenuItem, updateMenuItem } = await import('./useMenu');
const { useStoreSettings, saveStoreSettings } = await import('./useStoreSettings');
const { useOrders } = await import('./useOrders');
const { AuthProvider, useAuth } = await import('./useAuth');

const docSnap = (id: string, data: Record<string, unknown>) => ({ id, data: () => data });
const lastListener = () => listeners[listeners.length - 1]!;

beforeEach(() => {
  listeners.length = 0;
  vi.clearAllMocks();
});

describe('useMenu', () => {
  it('normalises, sorts by sortOrder, and builds the price book', () => {
    const { result } = renderHook(() => useMenu());
    expect(result.current.loading).toBe(true);
    act(() =>
      lastListener().next({
        docs: [
          docSnap('b', { name: 'Lunch', price: 27000, sortOrder: 2 }),
          docSnap('a', { name: 'Ricebowl', price: 15000, sortOrder: 1, isAvailable: false }),
          docSnap('c', { price: 'bad' }),
        ],
      }),
    );
    expect(result.current.items.map((i) => i.id)).toEqual(['a', 'b', 'c']);
    expect(result.current.items[2]).toMatchObject({ name: 'Menu', price: 0, isAvailable: true });
    expect(result.current.priceBook.a).toEqual({ name: 'Ricebowl', price: 15000, isAvailable: false });
  });

  it('surfaces listener errors', () => {
    const { result } = renderHook(() => useMenu());
    act(() => lastListener().error(new Error('denied')));
    expect(result.current.error?.message).toBe('denied');
    expect(result.current.loading).toBe(false);
  });

  it('add and update write timestamps', async () => {
    const draft = { name: 'X', description: '', price: 1, category: '', imagePath: '', isAvailable: true, sortOrder: 1 };
    await expect(addMenuItem(draft)).resolves.toBe('new-id');
    await updateMenuItem('a', { price: 16000 });
    expect(firestore.updateDoc).toHaveBeenCalledWith({ path: 'menu/a' }, { price: 16000, updatedAt: 'ts' });
  });
});

describe('useStoreSettings', () => {
  it('merges the stored doc over safe fallbacks', () => {
    const { result } = renderHook(() => useStoreSettings());
    act(() => lastListener().next({ data: () => ({ isOpen: false, openHours: '10-14', announcement: 42 }) }));
    expect(result.current.settings).toMatchObject({ isOpen: false, openHours: '10-14', announcement: '' });
    expect(result.current.loading).toBe(false);
  });

  it('keeps fallbacks when the doc is unreadable', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { result } = renderHook(() => useStoreSettings());
    act(() => lastListener().error(new Error('offline')));
    expect(result.current.settings.isOpen).toBe(true);
    expect(result.current.loading).toBe(false);
    expect(result.current.error?.message).toBe('offline');
  });

  it('saves with merge', async () => {
    await saveStoreSettings({ isOpen: false });
    expect(firestore.setDoc).toHaveBeenCalledWith(
      { path: 'settings/store' },
      { isOpen: false, updatedAt: 'ts' },
      { merge: true },
    );
  });
});

describe('useOrders', () => {
  const order = (id: string) => docSnap(id, { orderId: id, customerName: 'A', totalAmount: 1000, createdAt: new Date() });

  it('streams the live window and appends older pages until exhausted', async () => {
    const { result } = renderHook(() => useOrders());
    act(() => lastListener().next({ docs: [order('o1')] }));
    expect(result.current.live.map((o) => o.id)).toEqual(['o1']);

    vi.mocked(firestore.getDocs).mockResolvedValueOnce({ docs: [order('h1')], size: 1 } as never);
    await act(() => result.current.loadOlder());
    expect(result.current.orders.map((o) => o.id)).toEqual(['o1', 'h1']);
    expect(result.current.historyDone).toBe(true);
    expect(result.current.hasHistory).toBe(true);

    await act(() => result.current.loadOlder()); // exhausted: no further reads
    expect(firestore.getDocs).toHaveBeenCalledTimes(1);
  });

  it('reports listener and paging errors', async () => {
    const { result } = renderHook(() => useOrders());
    act(() => lastListener().error(new Error('index')));
    expect(result.current.error?.message).toBe('index');
    vi.mocked(firestore.getDocs).mockRejectedValueOnce(new Error('page'));
    await act(() => result.current.loadOlder());
    expect(result.current.historyError?.message).toBe('page');
    expect(result.current.error?.message).toBe('index'); // live error untouched
    expect(result.current.historyLoading).toBe(false);
  });

  it('patches loaded history rows after a write, leaving others alone', async () => {
    const { result } = renderHook(() => useOrders());
    act(() => lastListener().next({ docs: [] }));
    vi.mocked(firestore.getDocs).mockResolvedValueOnce({ docs: [order('h1'), order('h2')], size: 2 } as never);
    await act(() => result.current.loadOlder());
    act(() => result.current.patchHistory(['h1'], { paymentStatus: 'Paid' }));
    expect(result.current.orders.map((o) => o.paymentStatus)).toEqual(['Paid', 'Unpaid']);
  });
});

describe('useAuth', () => {
  const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>;

  it('is admin only when the allowlist doc exists', async () => {
    vi.mocked(firestore.getDoc).mockResolvedValueOnce({ exists: () => true } as never);
    const { result } = renderHook(() => useAuth(), { wrapper });
    await act(async () => authCb?.({ uid: 'owner' }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.isAdmin).toBe(true);

    vi.mocked(firestore.getDoc).mockResolvedValueOnce({ exists: () => false } as never);
    await act(async () => authCb?.({ uid: 'stranger' }));
    await waitFor(() => expect(result.current.isAdmin).toBe(false));
  });

  it('treats a failed allowlist read as not admin, and handles sign-out', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(firestore.getDoc).mockRejectedValueOnce(new Error('denied'));
    const { result } = renderHook(() => useAuth(), { wrapper });
    await act(async () => authCb?.({ uid: 'x' }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.isAdmin).toBe(false);

    await act(async () => authCb?.(null));
    expect(result.current.user).toBeNull();
    await result.current.login('a@b.c', 'pw');
    await result.current.logout();
    expect(authLib.signInWithEmailAndPassword).toHaveBeenCalled();
    expect(authLib.signOut).toHaveBeenCalled();
  });

  it('throws outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderHook(() => useAuth())).toThrow(/AuthProvider/);
  });
});
