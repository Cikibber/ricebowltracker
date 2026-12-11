import { LIMITS } from './constants';

export class PricingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PricingError';
  }
}

export interface MenuPriceInfo {
  name: string;
  price: number;
  isAvailable: boolean;
}

export interface RequestedItem {
  menuItemId: string;
  qty: number;
  price?: number; // ignored: client prices are never trusted
}

export interface PricedItem {
  menuItemId: string;
  name: string;
  qty: number;
  price: number;
}

export interface PricedOrder {
  items: PricedItem[];
  subtotal: number;
}

/** Price an order from the menu. Shared by the admin form and the createOrder function. */
export function priceItems(
  requested: readonly RequestedItem[],
  menu: Readonly<Record<string, MenuPriceInfo>>,
): PricedOrder {
  if (requested.length === 0) throw new PricingError('Pesanan kosong.');
  if (requested.length > LIMITS.MAX_ITEMS) throw new PricingError('Terlalu banyak item.');

  const qtyById = new Map<string, number>();
  for (const { menuItemId, qty } of requested) {
    if (!Number.isInteger(qty) || qty < 1 || qty > LIMITS.MAX_QTY) {
      throw new PricingError(`Jumlah tidak valid untuk ${menuItemId}.`);
    }
    const merged = (qtyById.get(menuItemId) ?? 0) + qty;
    if (merged > LIMITS.MAX_QTY) throw new PricingError(`Jumlah tidak valid untuk ${menuItemId}.`);
    qtyById.set(menuItemId, merged);
  }

  const items = [...qtyById].map(([menuItemId, qty]): PricedItem => {
    const entry = menu[menuItemId];
    if (!entry) throw new PricingError(`Menu ${menuItemId} tidak ditemukan.`);
    if (!entry.isAvailable) throw new PricingError(`${entry.name} sedang tidak tersedia.`);
    return { menuItemId, name: entry.name, qty, price: entry.price };
  });

  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  return { items, subtotal };
}
