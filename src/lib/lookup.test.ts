import { describe, expect, it } from 'vitest';
import { statusLink, toLookupKey } from './lookup';

describe('lookup helpers', () => {
  it('normalises customer input to the doc id', () => {
    expect(toLookupKey(' rb-261211-007 ', 'k7qm-2pxa')).toBe('RB-261211-007-K7QM2PXA');
  });

  it('builds a shareable status link', () => {
    expect(statusLink('https://x.web.app', 'RB-261211-007', 'K7QM2PXA')).toBe(
      'https://x.web.app/status#ref=RB-261211-007&code=K7QM2PXA',
    );
  });
});
