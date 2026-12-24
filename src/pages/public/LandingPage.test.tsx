import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MenuItem } from '../../hooks/useMenu';
import type { StoreSettings } from '../../hooks/useStoreSettings';
import { formatRupiah } from '../../lib/format';

// formatRupiah uses a no-break space; Testing Library normalises page text to plain spaces.
const rp = (n: number) => formatRupiah(n).replace(/\s/g, ' ');
import LandingPage from './LandingPage';

const menuState: { items: MenuItem[]; loading: boolean; error: Error | null } = {
  items: [],
  loading: false,
  error: null,
};
const storeState: { settings: StoreSettings; loading: boolean } = {
  settings: { isOpen: true, waNumber: '6281234567890', openHours: '', announcement: '' },
  loading: false,
};

vi.mock('../../firebase', () => ({ db: {} }));
vi.mock('../../hooks/useMenu', () => ({ useMenu: () => menuState }));
vi.mock('../../hooks/useStoreSettings', () => ({ useStoreSettings: () => storeState }));

const item = (over: Partial<MenuItem>): MenuItem => ({
  id: 'x',
  name: 'Ricebowl',
  description: 'Nasi dengan lauk harian.',
  price: 15000,
  category: 'Bowl',
  imagePath: '',
  isAvailable: true,
  sortOrder: 1,
  ...over,
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>,
  );

const menuSection = () => screen.getByRole('region', { name: /menu hari ini/i });

beforeEach(() => {
  menuState.items = [];
  menuState.loading = false;
  menuState.error = null;
  storeState.settings = { isOpen: true, waNumber: '6281234567890', openHours: '', announcement: '' };
  storeState.loading = false;
});

describe('LandingPage menu states', () => {
  it('shows a loading status while the menu loads', () => {
    menuState.loading = true;
    renderPage();
    expect(within(menuSection()).getByRole('status')).toHaveTextContent(/memuat menu/i);
  });

  it('shows an error when the menu cannot be read', () => {
    menuState.error = new Error('permission-denied');
    renderPage();
    expect(within(menuSection()).getByRole('alert')).toHaveTextContent(/menu belum bisa dimuat/i);
  });

  it('shows an empty state when there are no items', () => {
    renderPage();
    expect(within(menuSection()).getByText(/menu hari ini belum diisi/i)).toBeInTheDocument();
  });

  it('lists every item with its price and marks unavailable ones Habis', () => {
    menuState.items = [
      item({ id: 'a', name: 'Ricebowl', price: 15000 }),
      item({ id: 'b', name: 'Lunch Catering', price: 27000, isAvailable: false }),
    ];
    renderPage();
    const menu = menuSection();
    expect(within(menu).getByRole('heading', { name: 'Ricebowl' })).toBeInTheDocument();
    expect(within(menu).getByText(rp(15000))).toBeInTheDocument();
    expect(within(menu).getByText(rp(27000))).toBeInTheDocument();
    const soldOut = within(menu).getByRole('heading', { name: 'Lunch Catering' }).closest('li');
    expect(soldOut).not.toBeNull();
    expect(within(soldOut as HTMLElement).getByText('Habis')).toBeInTheDocument();
    expect(within(soldOut as HTMLElement).queryByRole('link')).toBeNull();
  });

  it('falls back to the matching photo when imagePath is empty or broken', () => {
    menuState.items = [
      item({ id: 'a', name: 'Ricebowl' }),
      item({ id: 'b', name: 'Lunch Catering', imagePath: '/menu-images/missing.png' }),
    ];
    renderPage();
    const menu = menuSection();
    const imgs = within(menu).getAllByRole('img');
    expect(imgs[0]).toHaveAttribute('src', '/menu/ricebowl.webp');
    expect(imgs[1]).toHaveAttribute('src', '/menu-images/missing.png');
    fireEvent.error(imgs[1] as HTMLElement);
    expect(imgs[1]).toHaveAttribute('src', '/menu/lunch-catering.webp');
  });
});

describe('LandingPage menu photos', () => {
  it('serves the WebP copy for the legacy root PNG paths', () => {
    menuState.items = [item({ id: 'a', name: 'Ricebowl', imagePath: '/ricebowl.png' })];
    renderPage();
    expect(within(menuSection()).getByRole('img')).toHaveAttribute('src', '/menu/ricebowl.webp');
  });
});

describe('LandingPage WhatsApp ordering', () => {
  it('links each available item to WhatsApp with the order message in a new tab', () => {
    menuState.items = [item({ id: 'a', name: 'Ricebowl', price: 15000 })];
    renderPage();
    const link = within(menuSection()).getByRole('link', { name: /pesan ricebowl/i });
    expect(link.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/6281234567890\?text=/);
    expect(decodeURIComponent(link.getAttribute('href') ?? '')).toContain('Ricebowl');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('disables ordering and explains why when no WhatsApp number is set', () => {
    storeState.settings = { ...storeState.settings, waNumber: '' };
    menuState.items = [item({ id: 'a', name: 'Ricebowl' })];
    renderPage();
    const waLinks = screen.queryAllByRole('link').filter((a) => a.getAttribute('href')?.includes('wa.me'));
    expect(waLinks).toHaveLength(0);
    const disabled = screen.getAllByRole('button', { name: /pesan/i });
    expect(disabled.length).toBeGreaterThan(0);
    disabled.forEach((b) => expect(b).toBeDisabled());
    expect(screen.getAllByText(/nomor whatsapp belum diatur/i).length).toBeGreaterThan(0);
  });
});

describe('LandingPage store settings', () => {
  it('shows open state, hours and the announcement when set', () => {
    storeState.settings = {
      isOpen: true,
      waNumber: '6281234567890',
      openHours: 'Senin sampai Jumat, 07.00 sampai 14.00',
      announcement: 'Libur tanggal 25 Desember.',
    };
    renderPage();
    expect(screen.getAllByText(/^buka/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Senin sampai Jumat, 07.00 sampai 14.00').length).toBeGreaterThan(0);
    expect(screen.getByText('Libur tanggal 25 Desember.')).toBeInTheDocument();
  });

  it('shows closed state and a muted fill for missing hours', () => {
    storeState.settings = { isOpen: false, waNumber: '6281234567890', openHours: '', announcement: '' };
    renderPage();
    expect(screen.getAllByText(/^tutup/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/jam buka belum diumumkan/i)).toHaveClass('fill');
  });

  it('mentions DonburiX only as coming soon, without links', () => {
    renderPage();
    const region = screen.getByRole('region', { name: /donburix/i });
    expect(within(region).getByText(/segera/i)).toBeInTheDocument();
    expect(within(region).queryByRole('link')).toBeNull();
  });

  it('stops taking orders while the store is closed', () => {
    menuState.items = [item({})];
    storeState.settings = { isOpen: false, waNumber: '6281234567890', openHours: '', announcement: '' };
    renderPage();
    expect(screen.queryAllByRole('link', { name: /pesan.*whatsapp/i })).toHaveLength(0);
    expect(screen.getAllByText(/Dapur sedang tutup/).length).toBeGreaterThan(0);
  });

  it('does not claim the number is missing while settings load', () => {
    storeState.loading = true;
    storeState.settings = { isOpen: true, waNumber: '', openHours: '', announcement: '' };
    renderPage();
    expect(screen.queryByText(/Nomor WhatsApp belum diatur\. Pemesanan/, { selector: 'p' })).not.toBeInTheDocument();
    storeState.loading = false;
  });
});
