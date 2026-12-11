import { useEffect, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from '../shared/constants';

/** settings/store: public, read by the web and the DonburiX app. Never put secrets here. */
export interface StoreSettings {
  isOpen: boolean;
  waNumber: string;
  openHours: string;
  announcement: string;
}

const FALLBACK: StoreSettings = {
  isOpen: true,
  waNumber: import.meta.env.VITE_WA_NUMBER ?? '',
  openHours: '',
  announcement: '',
};

const storeRef = () => doc(db, COLLECTIONS.SETTINGS, 'store');

const str = (v: unknown, fallback: string) => (typeof v === 'string' ? v : fallback);

/** Settings are a public document: never trust its shape. */
export function normalizeStoreSettings(data: Record<string, unknown> | undefined): StoreSettings {
  const d = data ?? {};
  return {
    isOpen: typeof d.isOpen === 'boolean' ? d.isOpen : FALLBACK.isOpen,
    waNumber: str(d.waNumber, FALLBACK.waNumber),
    openHours: str(d.openHours, FALLBACK.openHours),
    announcement: str(d.announcement, FALLBACK.announcement),
  };
}

export function useStoreSettings() {
  const [settings, setSettings] = useState<StoreSettings>(FALLBACK);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(
    () =>
      onSnapshot(
        storeRef(),
        (snap) => {
          setSettings(normalizeStoreSettings(snap.data()));
          setError(null);
          setLoading(false);
        },
        (err) => {
          console.error('Store settings unavailable', err);
          setError(err);
          setLoading(false);
        },
      ),
    [],
  );

  return { settings, loading, error };
}

export async function saveStoreSettings(patch: Partial<StoreSettings>): Promise<void> {
  await setDoc(storeRef(), { ...patch, updatedAt: serverTimestamp() }, { merge: true });
}
