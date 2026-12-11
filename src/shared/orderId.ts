import { toJakartaWallClock } from './time';

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

/** YYYY-MM-DD in Jakarta time; key for the daily order counter document. */
export function dayKey(date: Date): string {
  const w = toJakartaWallClock(date);
  return `${w.getUTCFullYear()}-${pad(w.getUTCMonth() + 1)}-${pad(w.getUTCDate())}`;
}

/** Human order reference: RB-YYMMDD-NNN (year included, so ids never repeat). */
export function formatOrderId(date: Date, sequence: number): string {
  if (Number.isNaN(date.getTime())) throw new RangeError('formatOrderId: invalid date');
  if (!Number.isInteger(sequence) || sequence < 1) throw new RangeError('formatOrderId: sequence must be a positive integer');
  const w = toJakartaWallClock(date);
  const yy = pad(w.getUTCFullYear() % 100);
  return `RB-${yy}${pad(w.getUTCMonth() + 1)}${pad(w.getUTCDate())}-${pad(sequence, 3)}`;
}

/** Normalise Indonesian phone input to 62xxxxxxxxx digits, or '' if unusable. */
export function normalizePhone(raw: string | null | undefined): string {
  const digits = (raw ?? '').replace(/\D/g, '');
  if (digits.length < 8) return '';
  if (digits.startsWith('62')) return `62${digits.slice(2).replace(/^0/, '')}`;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

// 8 chars from a 31-symbol alphabet (no 0/O, 1/I/L) is about 40 bits: not brute-forceable
// through unauthenticated gets. Never derived from the phone, so it leaks nothing.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const LOOKUP_CODE_LENGTH = 8;

type RandomBytes = (length: number) => Uint8Array;
const cryptoBytes: RandomBytes = (length) => crypto.getRandomValues(new Uint8Array(length));

/** Secret code the customer needs alongside the Ref # to view their order. */
export function generateLookupCode(randomBytes: RandomBytes = cryptoBytes): string {
  // ponytail: modulo bias over 256/31 is ~3%, irrelevant at 40 bits.
  return Array.from(randomBytes(LOOKUP_CODE_LENGTH), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

export function lookupKey(orderId: string, code: string): string {
  return `${orderId}-${code}`;
}

// Mirrors the regex in firestore.rules: keep both in sync.
export const LOOKUP_KEY_PATTERN = /^RB-([0-9]{4}|[0-9]{6})-[0-9]{3,5}-[A-HJKMNP-Z2-9]{8}$/;

export function isValidLookupKey(key: string): boolean {
  return LOOKUP_KEY_PATTERN.test(key);
}
