import { describe, expect, it } from 'vitest';
import { EMPTY_MENU_FORM, validateMenuForm } from './menuForm';

describe('validateMenuForm', () => {
  it('accepts a valid item and trims text', () => {
    const { draft, errors } = validateMenuForm({ ...EMPTY_MENU_FORM, name: ' Gyudon ', price: '25000', sortOrder: '1' });
    expect(errors).toEqual({});
    expect(draft).toMatchObject({ name: 'Gyudon', price: 25000, sortOrder: 1, isAvailable: true });
  });

  it.each(['0', '-5', '12.5', 'abc', ''])('rejects price %s', (price) => {
    const { draft, errors } = validateMenuForm({ ...EMPTY_MENU_FORM, name: 'X', price });
    expect(draft).toBeNull();
    expect(errors.price).toMatch(/whole number/);
  });

  it('requires a name and rejects script image paths', () => {
    const { errors } = validateMenuForm({ ...EMPTY_MENU_FORM, price: '1000', imagePath: 'javascript:alert(1)' });
    expect(errors.name).toBeDefined();
    expect(errors.imagePath).toBeDefined();
  });
});
