import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MenuPage from './MenuPage';

const menu = vi.hoisted(() => ({
  items: [{ id: 'm1', name: 'Gyudon', description: '', price: 25000, category: 'Bowl', imagePath: '', isAvailable: true, sortOrder: 1 }],
  addMenuItem: vi.fn(),
  updateMenuItem: vi.fn(),
}));
vi.mock('../../hooks/useMenu', () => ({
  useMenu: () => ({ items: menu.items, priceBook: {}, loading: false, error: null }),
  addMenuItem: menu.addMenuItem,
  updateMenuItem: menu.updateMenuItem,
}));

beforeEach(() => {
  vi.clearAllMocks();
  menu.addMenuItem.mockResolvedValue('new');
  menu.updateMenuItem.mockResolvedValue(undefined);
});

describe('MenuPage', () => {
  it('rejects a non-integer price and saves a valid new item', async () => {
    render(<MenuPage />);
    await userEvent.click(screen.getAllByRole('button', { name: 'Add item' })[0] as HTMLElement);
    const drawer = await screen.findByRole('dialog', { name: 'Add item' });
    await userEvent.type(within(drawer).getByLabelText(/^Name/), 'Katsudon');
    await userEvent.type(within(drawer).getByLabelText(/Price/), '12.5');
    await userEvent.click(within(drawer).getByRole('button', { name: 'Save item' }));
    expect(await within(drawer).findByText(/whole number above 0/)).toBeInTheDocument();
    expect(menu.addMenuItem).not.toHaveBeenCalled();
    await userEvent.clear(within(drawer).getByLabelText(/Price/));
    await userEvent.type(within(drawer).getByLabelText(/Price/), '30000');
    await userEvent.click(within(drawer).getByRole('button', { name: 'Save item' }));
    await waitFor(() => expect(menu.addMenuItem).toHaveBeenCalledWith(expect.objectContaining({ name: 'Katsudon', price: 30000 })));
  });

  it('toggles availability inline', async () => {
    render(<MenuPage />);
    await userEvent.click(screen.getByRole('switch', { name: 'Gyudon available' }));
    await waitFor(() => expect(menu.updateMenuItem).toHaveBeenCalledWith('m1', { isAvailable: false }));
  });
});
