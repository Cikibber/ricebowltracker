import { useEffect, useMemo, useState } from 'react';
import { addDoc, collection, doc, onSnapshot, serverTimestamp, updateDoc, type DocumentData } from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from '../shared/constants';
import type { MenuPriceInfo } from '../shared/pricing';

export interface MenuItem extends MenuPriceInfo {
  id: string;
  description: string;
  category: string;
  imagePath: string;
  sortOrder: number;
}

export type MenuItemDraft = Omit<MenuItem, 'id'>;

export function normalizeMenuItem(id: string, d: DocumentData): MenuItem {
  return {
    id,
    name: typeof d.name === 'string' ? d.name : 'Menu',
    description: typeof d.description === 'string' ? d.description : '',
    price: typeof d.price === 'number' ? d.price : 0,
    category: typeof d.category === 'string' ? d.category : '',
    imagePath: typeof d.imagePath === 'string' ? d.imagePath : '',
    isAvailable: d.isAvailable !== false,
    sortOrder: typeof d.sortOrder === 'number' ? d.sortOrder : 99,
  };
}

export function useMenu() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(
    () =>
      onSnapshot(
        collection(db, COLLECTIONS.MENU),
        (snap) => {
          const next = snap.docs
            .map((d) => normalizeMenuItem(d.id, d.data()))
            .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
          setItems(next);
          setError(null);
          setLoading(false);
        },
        (err) => {
          setError(err);
          setLoading(false);
        },
      ),
    [],
  );

  /** id -> price info, the shape priceItems() expects. */
  const priceBook = useMemo(
    () => Object.fromEntries(items.map((i) => [i.id, { name: i.name, price: i.price, isAvailable: i.isAvailable }])),
    [items],
  );

  return { items, priceBook, loading, error };
}

export async function addMenuItem(draft: MenuItemDraft): Promise<string> {
  const ref = await addDoc(collection(db, COLLECTIONS.MENU), { ...draft, updatedAt: serverTimestamp() });
  return ref.id;
}

export async function updateMenuItem(id: string, patch: Partial<MenuItemDraft>): Promise<void> {
  await updateDoc(doc(db, COLLECTIONS.MENU, id), { ...patch, updatedAt: serverTimestamp() });
}
