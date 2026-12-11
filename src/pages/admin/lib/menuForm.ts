import type { MenuItem, MenuItemDraft } from '../../../hooks/useMenu';

/** Text fields as typed; numbers are parsed and checked on save. */
export interface MenuFormValues {
  name: string;
  description: string;
  price: string;
  category: string;
  isAvailable: boolean;
  sortOrder: string;
  imagePath: string;
}

export type MenuFormErrors = Partial<Record<keyof MenuFormValues, string>>;

const MAX_PRICE = 10_000_000;

export const EMPTY_MENU_FORM: MenuFormValues = {
  name: '', description: '', price: '', category: '', isAvailable: true, sortOrder: '99', imagePath: '',
};

export function toFormValues(item: MenuItem): MenuFormValues {
  return {
    name: item.name,
    description: item.description,
    price: String(item.price),
    category: item.category,
    isAvailable: item.isAvailable,
    sortOrder: String(item.sortOrder),
    imagePath: item.imagePath,
  };
}

const isIntText = (s: string) => /^-?\d+$/.test(s.trim());

export function validateMenuForm(v: MenuFormValues): { draft: MenuItemDraft | null; errors: MenuFormErrors } {
  const errors: MenuFormErrors = {};
  const price = Number(v.price.trim());
  if (!v.name.trim()) errors.name = 'Enter a name.';
  if (!isIntText(v.price) || price <= 0 || price > MAX_PRICE) errors.price = 'Price must be a whole number above 0.';
  if (!isIntText(v.sortOrder)) errors.sortOrder = 'Sort order must be a whole number.';
  if (v.imagePath.trim() && /^(javascript|data):/i.test(v.imagePath.trim())) errors.imagePath = 'Use a normal image path or https link.';
  if (Object.keys(errors).length > 0) return { draft: null, errors };
  return {
    draft: {
      name: v.name.trim(),
      description: v.description.trim(),
      price,
      category: v.category.trim(),
      isAvailable: v.isAvailable,
      sortOrder: Number(v.sortOrder.trim()),
      imagePath: v.imagePath.trim(),
    },
    errors,
  };
}
