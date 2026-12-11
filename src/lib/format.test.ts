import { describe, expect, it } from 'vitest';
import { formatRupiah, formatTime } from './format';
import { orderMessage, paymentReminder, waLink } from './whatsapp';

describe('format', () => {
  it('formats rupiah without decimals', () => {
    expect(formatRupiah(15000).replace(/\s/g, ' ')).toMatch(/Rp\s?15\.000/);
    expect(formatRupiah(NaN)).toMatch(/Rp\s?0/);
  });

  it('formats time in Jakarta regardless of machine tz', () => {
    expect(formatTime(new Date('2026-12-11T05:07:00Z'))).toMatch(/12[.:]07/);
  });
});

describe('whatsapp', () => {
  it('encodes the message into a wa.me link', () => {
    const url = waLink('6281282836222', orderMessage('Ricebowl', 15000)) ?? '';
    expect(url.startsWith('https://wa.me/6281282836222?text=')).toBe(true);
    expect(decodeURIComponent(url.split('text=')[1]!)).toContain('Ricebowl');
  });

  it('normalises local numbers and rejects anything that is not a phone', () => {
    expect(waLink('0812-8283-6222', 'x')).toBe('https://wa.me/6281282836222?text=x');
    expect(waLink('1?text=hijack', 'x')).toBeNull();
    expect(waLink('', 'x')).toBeNull();
  });

  it('builds a payment reminder with the status link', () => {
    expect(paymentReminder('Budi S.', 'RB-261211-001', 30000, 'https://x/status')).toContain('https://x/status');
  });
});
