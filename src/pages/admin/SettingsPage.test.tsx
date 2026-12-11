import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SettingsPage from './SettingsPage';

const store = vi.hoisted(() => ({ saveStoreSettings: vi.fn(), error: null as Error | null }));
vi.mock('../../hooks/useStoreSettings', () => ({
  useStoreSettings: () => ({
    settings: { isOpen: true, waNumber: '', openHours: '', announcement: '' },
    loading: false,
    error: store.error,
  }),
  saveStoreSettings: store.saveStoreSettings,
}));

beforeEach(() => {
  vi.clearAllMocks();
  store.error = null;
  store.saveStoreSettings.mockResolvedValue(undefined);
});

describe('SettingsPage', () => {
  it('blocks editing when the settings could not be loaded', () => {
    store.error = new Error('permission-denied');
    render(<SettingsPage />);
    expect(screen.getByText('Could not load settings')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /save/i })).not.toBeInTheDocument();
  });

  it('labels the settings as public', () => {
    render(<SettingsPage />);
    expect(screen.getByText(/Public: anyone can read/)).toBeInTheDocument();
  });

  it('normalises the WhatsApp number on save', async () => {
    render(<SettingsPage />);
    await userEvent.type(screen.getByLabelText(/WhatsApp number/), '0812-3456-7890');
    await userEvent.click(screen.getByRole('button', { name: 'Save settings' }));
    await waitFor(() =>
      expect(store.saveStoreSettings).toHaveBeenCalledWith({ waNumber: '6281234567890', openHours: '', announcement: '' }),
    );
  });

  it('rejects an unusable number', async () => {
    render(<SettingsPage />);
    await userEvent.type(screen.getByLabelText(/WhatsApp number/), '12');
    await userEvent.click(screen.getByRole('button', { name: 'Save settings' }));
    expect((await screen.findAllByText(/valid Indonesian number/)).length).toBeGreaterThan(0);
    expect(store.saveStoreSettings).not.toHaveBeenCalled();
    expect(store.saveStoreSettings).not.toHaveBeenCalled();
  });

  it('saves the open switch immediately', async () => {
    render(<SettingsPage />);
    await userEvent.click(screen.getByRole('switch', { name: 'Store open' }));
    await waitFor(() => expect(store.saveStoreSettings).toHaveBeenCalledWith({ isOpen: false }));
  });
});
