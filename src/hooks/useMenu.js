import { useState, useEffect } from 'react';
import { collection, onSnapshot, query, orderBy, doc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { normalizeMenuItem } from '../data/utils';

export function useMenu() {
  const [menuItems, setMenuItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const menuRef = collection(db, 'menu');
    const q = query(menuRef, orderBy('name'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items = snapshot.docs.map((docSnap) =>
        normalizeMenuItem({ id: docSnap.id, ...docSnap.data() })
      );
      setMenuItems(items);
      setLoading(false);
    }, (err) => {
      console.error('Error fetching menu:', err);
      setError(err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Add a new menu item to Firestore
  const addMenuItem = async (menuData) => {
    try {
      const menuRef = doc(collection(db, 'menu'));
      await setDoc(menuRef, {
        name: menuData.name ?? 'Unnamed Item',
        description: menuData.description ?? '',
        price: menuData.price ?? 0,
        imagePath: menuData.imagePath ?? '',
        category: menuData.category ?? 'Uncategorized',
        isAvailable: menuData.isAvailable ?? true,
        createdAt: serverTimestamp(),
      });
      return menuRef.id;
    } catch (err) {
      console.error('Error adding menu item:', err);
      throw err;
    }
  };

  // Update an existing menu item in Firestore
  const updateMenuItem = async (menuId, updates) => {
    try {
      const menuRef = doc(db, 'menu', menuId);
      await updateDoc(menuRef, {
        ...updates,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error('Error updating menu item:', err);
      throw err;
    }
  };

  const categories = [...new Set(menuItems.map((item) => item.category).filter(Boolean))];

  return { menuItems, categories, loading, error, addMenuItem, updateMenuItem };
}
