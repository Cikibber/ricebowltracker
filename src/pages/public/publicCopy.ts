import type { OrderStatus, PaymentStatus } from '../../shared';

export const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  Paid: 'Lunas',
  Unpaid: 'Belum dibayar',
};

export const ORDER_LABEL: Record<OrderStatus, string> = {
  Pending: 'Menunggu',
  Cooking: 'Dimasak',
  Ready: 'Siap',
  Delivered: 'Diantar',
  Cancelled: 'Dibatalkan',
};

/** The happy path in order; Cancelled sits outside it. */
export const ORDER_STEPS: readonly OrderStatus[] = ['Pending', 'Cooking', 'Ready', 'Delivered'];

export const NO_WA_NUMBER = 'Nomor WhatsApp belum diatur. Pemesanan dibuka setelah admin mengisinya.';

export const STORE_CLOSED = 'Dapur sedang tutup. Pemesanan dibuka lagi saat kami buka.';

/** Why ordering is unavailable right now, or '' when it is open (or not known yet). */
export function orderBlock(store: { settings: { isOpen: boolean; waNumber: string }; isLoading: boolean }): string {
  if (store.isLoading) return '';
  if (!store.settings.isOpen) return STORE_CLOSED;
  return store.settings.waNumber ? '' : NO_WA_NUMBER;
}

export const GREETING = 'Halo RiceBowl Daily Kitchen, saya mau pesan.';

const PHOTO_BY_KEYWORD: ReadonlyArray<[RegExp, string]> = [
  [/breakfast|sarapan/i, '/menu/breakfast-catering.webp'],
  [/lunch|catering|katering/i, '/menu/lunch-catering.webp'],
];

/** The photo in public/ that matches an item name; Ricebowl is the default. */
export function fallbackPhoto(name: string): string {
  return PHOTO_BY_KEYWORD.find(([re]) => re.test(name))?.[1] ?? '/menu/ricebowl.webp';
}

/** The first seeded menu docs point at the root PNGs; serve their WebP copies. */
const LEGACY_PHOTO = /^\/(ricebowl|lunch-catering|breakfast-catering)\.png$/;

/** The photo to show first for a menu item. */
export function menuPhotoSrc(imagePath: string, name: string): string {
  if (!imagePath) return fallbackPhoto(name);
  return imagePath.replace(LEGACY_PHOTO, '/menu/$1.webp');
}
