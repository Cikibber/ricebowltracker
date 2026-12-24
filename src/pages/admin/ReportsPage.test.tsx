import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeOrder } from './lib/fixtures';
import ReportsPage from './ReportsPage';

const orders = [
  makeOrder({ id: 'a', createdAt: new Date(), items: [{ menuItemId: 'm1', name: 'Gyudon', qty: 3, price: 25000 }] }),
];
const loadSince = vi.fn();
vi.mock('../../firebase', () => ({ db: { fake: true } }));
vi.mock('../../hooks/useOrders', () => ({ useOrders: () => ({ orders, live: orders, loading: false, error: null, loadSince, extraLoading: false, extraError: null }) }));
const ops = vi.hoisted(() => ({ summarizeRange: vi.fn() }));
vi.mock('../../lib/orders', () => ops);

const renderAt = (url: string) => render(<MemoryRouter initialEntries={[url]}><ReportsPage /></MemoryRouter>);

beforeEach(() => {
  vi.clearAllMocks();
  ops.summarizeRange.mockResolvedValue({ orders: 4, billed: 200000, collected: 150000, received: 90000, cancelled: 1 });
});

describe('ReportsPage', () => {
  it('summarises the custom range from the URL', async () => {
    renderAt('/admin/reports?range=custom&from=2026-12-01&to=2026-12-02');
    await waitFor(() => expect(ops.summarizeRange).toHaveBeenCalled());
    const [, start, end] = ops.summarizeRange.mock.calls[0] as [unknown, Date, Date];
    expect(start.toISOString()).toBe('2026-11-30T17:00:00.000Z');
    expect(end.toISOString()).toBe('2026-12-02T17:00:00.000Z');
    expect(await screen.findByText(/200\.000/)).toBeInTheDocument();
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(screen.getByText(/90\.000/)).toBeInTheDocument();
    expect(screen.getByText('Same as the period before')).toBeInTheDocument();
    expect(loadSince).toHaveBeenCalledWith(start, end);
  });

  it('switches preset and shows the product mix and chart', async () => {
    renderAt('/admin/reports');
    await userEvent.click(screen.getByRole('radio', { name: 'Month' }));
    await waitFor(() => expect(ops.summarizeRange).toHaveBeenCalledTimes(4));
    expect(screen.getByRole('img', { name: /last 30 days/ })).toBeInTheDocument();
    expect(screen.getByText('Gyudon')).toBeInTheDocument();
    expect(screen.getByText(/75\.000/)).toBeInTheDocument();
  });

  it('shows an error when totals fail', async () => {
    ops.summarizeRange.mockRejectedValue(new Error('Gagal memuat.'));
    renderAt('/admin/reports');
    expect(await screen.findByText('Could not load totals')).toBeInTheDocument();
  });
});
