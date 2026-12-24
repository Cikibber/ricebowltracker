import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Order } from '../../lib/orders';
import { makeOrder } from './lib/fixtures';
import OrdersPage from './OrdersPage';

const state = { orders: [] as Order[] };
const loadOlder = vi.fn();
const patchHistory = vi.fn();
const loadUnpaid = vi.fn();
vi.mock('../../firebase', () => ({ db: { fake: true } }));
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ user: { uid: 'admin1' }, isAdmin: true }) }));
vi.mock('../../hooks/useOrders', () => ({
  useOrders: () => ({
    orders: state.orders, live: state.orders, loading: false, error: null,
    loadOlder, patchHistory, historyLoading: false, historyDone: false, historyError: null,
    loadUnpaid, extraLoading: false, extraError: null,
  }),
}));
vi.mock('../../hooks/useMenu', () => ({
  useMenu: () => ({
    items: [], loading: false, error: null,
    priceBook: {
      m1: { name: 'Gyudon', price: 25000, isAvailable: true },
      m2: { name: 'Katsudon', price: 30000, isAvailable: true },
    },
  }),
}));
const ops = vi.hoisted(() => ({
  setOrderStatus: vi.fn(),
  setPaymentStatus: vi.fn(),
  markOrdersPaid: vi.fn(),
  createTrackerOrder: vi.fn(),
  updateTrackerOrder: vi.fn(),
}));
vi.mock('../../lib/orders', () => ops);
const dl = vi.hoisted(() => ({ downloadText: vi.fn(), copyText: vi.fn() }));
vi.mock('./lib/download', () => dl);

const budi = makeOrder({ id: 'a', orderId: 'RB-261211-001', customerName: 'Budi', paymentStatus: 'Unpaid' });
const sari = makeOrder({ id: 'b', orderId: 'RB-261211-002', customerName: 'Sari', paymentStatus: 'Paid' });
const tono = makeOrder({ id: 'c', orderId: 'RB-261211-003', customerName: 'Tono', paymentStatus: 'Unpaid' });

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <OrdersPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  state.orders = [budi, sari, tono];
  ops.markOrdersPaid.mockResolvedValue({ paidIds: ['a', 'c'], failed: 0 });
});

describe('OrdersPage', () => {
  it('applies filters from the URL', () => {
    renderAt('/admin/orders?payment=Paid');
    const table = screen.getByRole('table');
    expect(within(table).getByText('Sari')).toBeInTheDocument();
    expect(within(table).queryByText('Budi')).not.toBeInTheDocument();
  });

  it('filters by the q param over name and Ref', () => {
    renderAt('/admin/orders?q=003');
    const table = screen.getByRole('table');
    expect(within(table).getByText('Tono')).toBeInTheDocument();
    expect(within(table).queryByText('Sari')).not.toBeInTheDocument();
  });

  it('exports the filtered rows as CSV with a dated filename', async () => {
    renderAt('/admin/orders?payment=Unpaid&from=2026-12-01&to=2026-12-11');
    await userEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
    expect(dl.downloadText).toHaveBeenCalledTimes(1);
    const [filename, csv] = dl.downloadText.mock.calls[0] as [string, string];
    expect(filename).toBe('orders-2026-12-01_2026-12-11.csv');
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv).toContain('RB-261211-001');
    expect(csv).toContain('RB-261211-003');
    expect(csv).not.toContain('RB-261211-002');
  });

  it('confirms before marking the filtered unpaid orders as paid', async () => {
    renderAt('/admin/orders?payment=Unpaid');
    await userEvent.click(screen.getByRole('button', { name: 'Mark 2 as paid' }));
    expect(ops.markOrdersPaid).not.toHaveBeenCalled();
    await userEvent.click(await screen.findByRole('button', { name: 'Mark paid' }));
    await waitFor(() => expect(ops.markOrdersPaid).toHaveBeenCalledWith({ fake: true }, [budi, tono], 'admin1'));
    // older (non-live) rows get the new status locally, so the bulk button cannot repeat the write
    await waitFor(() => expect(patchHistory).toHaveBeenCalledWith(['a', 'c'], expect.objectContaining({ paymentStatus: 'Paid' })));
  });

  it('shows an empty state with a clear action when nothing matches', async () => {
    renderAt('/admin/orders?q=nobody');
    expect(screen.getByText('No orders match')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Show all orders' }));
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('creates a tracker order and shows the Ref and code', async () => {
    ops.createTrackerOrder.mockResolvedValue({ id: 'n1', orderId: 'RB-261211-004', lookupCode: 'QWERTY23' });
    renderAt('/admin/orders');
    await userEvent.click(screen.getByRole('button', { name: 'New order' }));
    const drawer = await screen.findByRole('dialog', { name: 'New order' });
    await userEvent.type(within(drawer).getByLabelText(/Customer name/), 'Rina');
    await userEvent.type(within(drawer).getByLabelText(/Phone/), '0812 3456 7890');
    await userEvent.click(within(drawer).getByRole('button', { name: 'Add one Gyudon' }));
    await userEvent.click(within(drawer).getByRole('button', { name: 'Add one Gyudon' }));
    expect(within(drawer).getByText('Rp 50.000', { exact: false })).toBeInTheDocument();
    await userEvent.click(within(drawer).getByRole('button', { name: 'Save order' }));
    await waitFor(() => expect(ops.createTrackerOrder).toHaveBeenCalledTimes(1));
    const [, input] = ops.createTrackerOrder.mock.calls[0] as [unknown, Record<string, unknown>];
    expect(input).toMatchObject({
      customerName: 'Rina', customerPhone: '0812 3456 7890', items: [{ menuItemId: 'm1', qty: 2 }],
      paymentStatus: 'Unpaid', orderStatus: 'Pending',
    });
    expect(await within(drawer).findByText('RB-261211-004')).toBeInTheDocument();
    expect(within(drawer).getByText('QWERTY23')).toBeInTheDocument();
    expect(within(drawer).getByRole('link', { name: /Send on WhatsApp/ })).toHaveAttribute(
      'href', expect.stringMatching(/^https:\/\/wa\.me\/6281234567890\?text=/),
    );
  });

  it('asks for unpaid orders of any age only in the unpaid view', () => {
    const { unmount } = renderAt('/admin/orders');
    expect(loadUnpaid).not.toHaveBeenCalled();
    unmount();
    renderAt('/admin/orders?payment=Unpaid');
    expect(loadUnpaid).toHaveBeenCalled();
  });

  it('reports a partly failed bulk payment', async () => {
    ops.markOrdersPaid.mockResolvedValue({ paidIds: ['a'], failed: 1 });
    renderAt('/admin/orders?payment=Unpaid');
    await userEvent.click(screen.getByRole('button', { name: 'Mark 2 as paid' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Mark paid' }));
    expect((await screen.findAllByText(/1 marked paid, 1 failed/)).length).toBeGreaterThan(0);
  });

  async function openAction(ref: string, action: string) {
    const row = screen.getByText(ref).closest('tr') as HTMLElement;
    await userEvent.click(within(row).getByRole('button', { name: /Actions/ }));
    await userEvent.click(await screen.findByRole('menuitem', { name: action }));
  }

  it('edits an order with its values filled in', async () => {
    ops.updateTrackerOrder.mockResolvedValue({ totalAmount: 75000 });
    renderAt('/admin/orders');
    await openAction('RB-261211-001', 'Edit order');
    const drawer = await screen.findByRole('dialog', { name: 'Edit RB-261211-001' });
    expect(within(drawer).getByLabelText(/Customer name/)).toHaveValue('Budi');
    await userEvent.click(within(drawer).getByRole('button', { name: 'Add one Gyudon' }));
    await userEvent.click(within(drawer).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(ops.updateTrackerOrder).toHaveBeenCalledTimes(1));
    const [, target, input] = ops.updateTrackerOrder.mock.calls[0] as [unknown, Order, Record<string, unknown>];
    expect(target.id).toBe('a');
    expect(input).toMatchObject({ items: [{ menuItemId: 'm1', qty: 3 }] });
    await waitFor(() => expect(patchHistory).toHaveBeenCalledWith(['a'], { totalAmount: 75000 }));
  });

  it('confirms before throwing away a typed order', async () => {
    renderAt('/admin/orders');
    await userEvent.click(screen.getByRole('button', { name: 'New order' }));
    const drawer = await screen.findByRole('dialog', { name: 'New order' });
    await userEvent.type(within(drawer).getByLabelText(/Customer name/), 'Rina');
    await userEvent.click(within(drawer).getByRole('button', { name: 'Cancel' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Discard' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'New order' })).not.toBeInTheDocument());
  });
});
