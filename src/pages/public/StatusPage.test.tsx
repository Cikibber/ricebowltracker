import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LookupResult, PublicOrder } from '../../lib/lookup';
import { formatRupiah } from '../../lib/format';

const rp = (n: number) => formatRupiah(n).replace(/\s/g, ' ');
import StatusPage from './StatusPage';

const fetchPublicOrder = vi.fn<(db: unknown, ref: string, code: string) => Promise<LookupResult>>();

vi.mock('../../firebase', () => ({ db: { fake: true } }));
vi.mock('../../lib/lookup', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/lookup')>()),
  fetchPublicOrder: (db: unknown, ref: string, code: string) => fetchPublicOrder(db, ref, code),
}));
vi.mock('../../hooks/useStoreSettings', () => ({
  useStoreSettings: () => ({
    settings: { isOpen: true, waNumber: '6281234567890', openHours: '', announcement: '' },
    loading: false,
  }),
}));

const order: PublicOrder = {
  orderId: 'RB-261211-007',
  customerName: 'Budi S.',
  items: [
    { name: 'Ricebowl', qty: 2, price: 15000 },
    { name: 'Lunch Catering', qty: 1, price: 27000 },
  ],
  totalAmount: 57000,
  paymentStatus: 'Paid',
  orderStatus: 'Cooking',
  spiceLevel: 'Normal',
  createdAt: new Date('2026-12-11T04:00:00Z'),
};

const renderAt = (url = '/status') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <StatusPage />
    </MemoryRouter>,
  );

async function submit(ref: string, code: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/nomor pesanan/i), ref);
  await user.type(screen.getByLabelText(/kode/i), code);
  await user.click(screen.getByRole('button', { name: /cek status/i }));
}

beforeEach(() => {
  fetchPublicOrder.mockReset();
  document.title = 'RiceBowl Daily Kitchen';
});

describe('StatusPage', () => {
  it('still reads older ?ref=&code= links', async () => {
    fetchPublicOrder.mockResolvedValueOnce({ kind: 'not-found' });
    renderAt('/status?ref=RB-261211-007&code=K7QM2PXA');
    await waitFor(() => expect(fetchPublicOrder).toHaveBeenCalledWith(expect.anything(), 'RB-261211-007', 'K7QM2PXA'));
  });

  it('shows the empty form when the URL has no ref and code', () => {
    renderAt();
    expect(screen.getByLabelText(/nomor pesanan/i)).toHaveAttribute('placeholder', 'RB-261211-007');
    expect(screen.getByLabelText(/kode/i)).toHaveAttribute('maxlength', '8');
    expect(fetchPublicOrder).not.toHaveBeenCalled();
  });

  it('fetches automatically from #ref=&code= and shows the order', async () => {
    fetchPublicOrder.mockResolvedValue({ kind: 'found', order });
    renderAt('/status#ref=RB-261211-007&code=K7QM2PXA');
    expect(await screen.findByText('Budi S.')).toBeInTheDocument();
    expect(fetchPublicOrder).toHaveBeenCalledWith({ fake: true }, 'RB-261211-007', 'K7QM2PXA');
    const result = screen.getByRole('region', { name: /^pesanan/i });
    expect(within(result).getByText('Lunas')).toBeInTheDocument();
    expect(within(result).getAllByText('Dimasak').length).toBeGreaterThan(0);
    expect(within(result).getByText(rp(57000))).toBeInTheDocument();
    expect(within(result).getByText('Ricebowl')).toBeInTheDocument();
  });

  it('shows a loading status while fetching', async () => {
    fetchPublicOrder.mockReturnValue(new Promise(() => {}));
    renderAt('/status#ref=RB-261211-007&code=K7QM2PXA');
    expect(await screen.findByRole('status')).toHaveTextContent(/mencari pesanan/i);
  });

  it('shows Belum dibayar and Dibatalkan labels', async () => {
    fetchPublicOrder.mockResolvedValue({
      kind: 'found',
      order: { ...order, paymentStatus: 'Unpaid', orderStatus: 'Cancelled' },
    });
    renderAt('/status#ref=RB-261211-007&code=K7QM2PXA');
    expect(await screen.findByText('Belum dibayar')).toBeInTheDocument();
    expect(screen.getAllByText('Dibatalkan').length).toBeGreaterThan(0);
  });

  it('submits the form and shows not found', async () => {
    fetchPublicOrder.mockResolvedValue({ kind: 'not-found' });
    renderAt();
    await submit('RB-261211-007', 'K7QM2PXA');
    expect(await screen.findByRole('alert')).toHaveTextContent(/tidak ditemukan/i);
    expect(fetchPublicOrder).toHaveBeenCalledWith({ fake: true }, 'RB-261211-007', 'K7QM2PXA');
  });

  it('shows an invalid input message', async () => {
    fetchPublicOrder.mockResolvedValue({ kind: 'invalid' });
    renderAt();
    await submit('RB-1', 'ABC');
    expect(await screen.findByRole('alert')).toHaveTextContent(/format/i);
  });

  it('shows an error when the lookup fails', async () => {
    fetchPublicOrder.mockRejectedValue(new Error('permission-denied'));
    renderAt('/status#ref=RB-261211-007&code=K7QM2PXA');
    expect(await screen.findByRole('alert')).toHaveTextContent(/belum bisa dicek/i);
  });

  it('never echoes the code into the page title', async () => {
    fetchPublicOrder.mockResolvedValue({ kind: 'found', order });
    renderAt('/status#ref=RB-261211-007&code=K7QM2PXA');
    await screen.findByText('Budi S.');
    await waitFor(() => expect(document.title).toMatch(/status pesanan/i));
    expect(document.title).not.toContain('K7QM2PXA');
  });
});
