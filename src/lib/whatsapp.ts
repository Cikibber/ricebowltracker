import { normalizePhone } from '../shared/orderId';
import { formatRupiah } from './format';

const WA_PHONE = /^62\d{8,13}$/;

/**
 * wa.me link with a prefilled message, or null when the number is not a valid
 * Indonesian mobile. Phones can come from customer-written docs, so a value like
 * `1?text=x` must never reach the URL.
 */
export function waLink(phone: string, message: string): string | null {
  const digits = normalizePhone(phone);
  if (!WA_PHONE.test(digits)) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function orderMessage(itemName: string, price: number): string {
  return [
    `Halo, saya mau pesan ${itemName} (${formatRupiah(price)}).`,
    'Jumlah porsi: ',
    'Level pedas: Normal / Pedas / Extra Pedas',
    'Alamat & catatan: ',
  ].join('\n');
}

export function paymentReminder(name: string, orderId: string, total: number, link: string): string {
  return [
    `Halo ${name}, pengingat pembayaran pesanan ${orderId} sebesar ${formatRupiah(total)}.`,
    `Cek status: ${link}`,
    'Terima kasih!',
  ].join('\n');
}
