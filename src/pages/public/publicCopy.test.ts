import { describe, expect, it } from 'vitest';
import { menuPhotoSrc } from './publicCopy';

describe('menuPhotoSrc', () => {
  it.each([
    ['/ricebowl.png', '/menu/ricebowl.webp'],
    ['/lunch-catering.png', '/menu/lunch-catering.webp'],
    ['/breakfast-catering.png', '/menu/breakfast-catering.webp'],
  ])('maps legacy %s to its WebP copy', (path, expected) => {
    expect(menuPhotoSrc(path, 'x')).toBe(expected);
  });

  it('falls back to the keyword photo when the path is empty', () => {
    expect(menuPhotoSrc('', 'Lunch Catering')).toBe('/menu/lunch-catering.webp');
  });

  it('passes other paths and URLs through unchanged', () => {
    expect(menuPhotoSrc('https://cdn.example.com/a.png', 'x')).toBe('https://cdn.example.com/a.png');
    expect(menuPhotoSrc('/menu-images/ricebowl.png', 'x')).toBe('/menu-images/ricebowl.png');
  });
});
