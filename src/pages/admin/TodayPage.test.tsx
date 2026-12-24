import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Order } from '../../lib/orders';
import { makeOrder } from './lib/fixtures';
import TodayPage from './TodayPage';
import { NewOrderAlerts } from './today/NewOrderAlerts';

const patchHistory = vi.fn();
const state = { live: [] as Order[], loading: false };
vi.mock('../../firebase', () => ({ db: { fake: true } }));
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ user: { uid: 'admin1' }, isAdmin: true }) }));
vi.mock('../../hooks/useOrders', () => ({
  useOrders: () => ({ live: state.live, orders: state.live, loading: state.loading, error: null, patchHistory }),
}));
vi.mock('../../hooks/useStoreSettings', () => ({
  useStoreSettings: () => ({ settings: { isOpen: true, waNumber: '', openHours: '', announcement: '' }, loading: false }),
  saveStoreSettings: vi.fn().mockResolvedValue(undefined),
}));
const ops = vi.hoisted(() => ({
  setOrderStatus: vi.fn(),
  setPaymentStatus: vi.fn(),
  fetchReceivables: vi.fn(),
}));
vi.mock('../../lib/orders', () => ops);
vi.mock('../../hooks/useMenu', () => ({ useMenu: () => ({ items: [], priceBook: {}, loading: false, error: null }) }));

const now = () => new Date();

function ui() {
  return (
    <MemoryRouter>
      <NewOrderAlerts>
        <TodayPage />
      </NewOrderAlerts>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  ops.setOrderStatus.mockResolvedValue(undefined);
  ops.setPaymentStatus.mockResolvedValue(undefined);
  ops.fetchReceivables.mockResolvedValue({ count: 3, amount: 120000 });
  state.loading = false;
  state.live = [];
});

describe('TodayPage', () => {
  it('advances a pending order to Cooking with one tap', async () => {
    const order = makeOrder({ id: 'p1', orderId: 'RB-1', orderStatus: 'Pending', createdAt: now() });
    state.live = [order];
    render(ui());
    const ticket = screen.getByRole('article', { name: /RB-1/ });
    await userEvent.click(within(ticket).getByRole('button', { name: 'Start cooking' }));
    expect(ops.setOrderStatus).toHaveBeenCalledWith({ fake: true }, order, 'Cooking', 'admin1');
  });

  it('marks a ready order delivered and toggles payment', async () => {
    const order = makeOrder({ id: 'r1', orderId: 'RB-2', orderStatus: 'Ready', createdAt: now() });
    state.live = [order];
    render(ui());
    const ticket = screen.getByRole('article', { name: /RB-2/ });
    await userEvent.click(within(ticket).getByRole('button', { name: 'Delivered' }));
    expect(ops.setOrderStatus).toHaveBeenCalledWith({ fake: true }, order, 'Delivered', 'admin1');
    await userEvent.click(within(ticket).getByRole('switch', { name: 'Paid' }));
    expect(ops.setPaymentStatus).toHaveBeenCalledWith({ fake: true }, order, 'Paid', 'admin1');
    await waitFor(() => expect(ops.fetchReceivables).toHaveBeenCalledTimes(2));
  });

  it('shows today totals and all-time receivables', async () => {
    state.live = [
      makeOrder({ id: 'a', totalAmount: 30000, paymentStatus: 'Paid', createdAt: now() }),
      makeOrder({ id: 'b', totalAmount: 20000, createdAt: now() }),
    ];
    render(ui());
    expect(screen.getByText('Billed today')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /3 unpaid/ })).toHaveAttribute('href', '/admin/orders?payment=Unpaid');
  });

  it('offers a way back right after a mis-tapped Delivered', async () => {
    const order = makeOrder({ id: 'r9', orderId: 'RB-9', orderStatus: 'Ready', createdAt: now() });
    state.live = [order];
    render(ui());
    await userEvent.click(within(screen.getByRole('article', { name: /RB-9/ })).getByRole('button', { name: 'Delivered' }));
    // toasts outlive a test's unmount, so pick the button inside this order's toast
    const reopen = await waitFor(() => {
      const button = screen.getAllByRole('button', { name: 'Reopen', hidden: true })
        .find((b) => b.closest('.astryx-toast')?.textContent?.includes('RB-9'));
      expect(button).toBeDefined();
      return button as HTMLElement;
    });
    await userEvent.click(reopen);
    expect(ops.setOrderStatus).toHaveBeenLastCalledWith({ fake: true }, order, 'Ready', 'admin1');
  });

  it('keeps a second order busy while the first one finishes', async () => {
    const a = makeOrder({ id: 'a', orderId: 'RB-A', orderStatus: 'Pending', createdAt: now() });
    const b = makeOrder({ id: 'b', orderId: 'RB-B', orderStatus: 'Pending', createdAt: now() });
    state.live = [a, b];
    const finish: Record<string, () => void> = {};
    ops.setOrderStatus.mockImplementation((_db: unknown, o: Order) => new Promise<void>((r) => { finish[o.id] = r; }));
    render(ui());
    const ticket = (name: RegExp) => within(screen.getByRole('article', { name }));
    await userEvent.click(ticket(/RB-A/).getByRole('button', { name: 'Start cooking' }));
    await userEvent.click(ticket(/RB-B/).getByRole('button', { name: 'Start cooking' }));
    finish.a?.();
    await waitFor(() => expect(ticket(/RB-A/).getByRole('switch', { name: 'Paid' })).not.toHaveAttribute('aria-disabled', 'true'));
    expect(ticket(/RB-B/).getByRole('switch', { name: 'Paid' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('lists unfinished orders from earlier days', () => {
    state.live = [makeOrder({ id: 'y', orderStatus: 'Ready', createdAt: new Date(Date.now() - 2 * 86_400_000) })];
    render(ui());
    expect(screen.getByText('Unfinished from earlier days (1)')).toBeInTheDocument();
  });

  it('shows an empty queue message', () => {
    render(ui());
    expect(screen.getByText('No open orders')).toBeInTheDocument();
  });

  it('announces a DonburiX order that arrives after load', async () => {
    state.live = [makeOrder({ id: 'old', createdAt: now() })];
    const { rerender } = render(ui());
    expect(document.title).not.toMatch(/new/);
    state.live = [
      makeOrder({ id: 'dx1', orderId: 'DX-261211-007', source: 'donburix', lookupKey: null, arrived: true, createdAt: now() }),
      ...state.live,
    ];
    rerender(ui());
    expect(await screen.findByText(/New DonburiX order: DX-261211-007/)).toBeInTheDocument();
    expect(document.title).toMatch(/^\(1 new\)/);
    expect(screen.getByText('Arrived')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Mark seen' }));
    expect(document.title).not.toMatch(/new/);
  });
});
