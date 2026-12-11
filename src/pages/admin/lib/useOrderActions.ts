import { useCallback, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { db } from '../../../firebase';
import { useAuth } from '../../../hooks/useAuth';
import { setOrderStatus, setPaymentStatus, type Order } from '../../../lib/orders';
import { ORDER_STATUS, PAYMENT_STATUS, type OrderStatus } from '../../../shared/constants';
import { errorText } from './orderMeta';

type Options = {
  /** Called after a write that changes money owed (payment or cancel). */
  onMoneyChanged?: () => void;
  /** Applies a successful write to rows that have no live listener. */
  onApplied?: (ids: readonly string[], patch: Partial<Order>) => void;
};

/** Status and payment changes with a busy flag per order and visible errors. */
export function useOrderActions({ onMoneyChanged, onApplied }: Options = {}) {
  const { user } = useAuth();
  const showToast = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);
  const actor = user?.uid ?? '';

  const run = useCallback(
    async (order: Order, work: () => Promise<void>) => {
      setBusyId(order.id);
      try {
        await work();
      } catch (err) {
        showToast({ body: errorText(err), type: 'error' });
      } finally {
        setBusyId(null);
      }
    },
    [showToast],
  );

  const changeStatus = useCallback(
    (order: Order, to: OrderStatus) =>
      run(order, async () => {
        await setOrderStatus(db, order, to, actor);
        onApplied?.([order.id], { orderStatus: to });
        if (to === ORDER_STATUS.CANCELLED) onMoneyChanged?.();
      }),
    [run, actor, onApplied, onMoneyChanged],
  );

  const togglePaid = useCallback(
    (order: Order) =>
      run(order, async () => {
        const to = order.paymentStatus === PAYMENT_STATUS.PAID ? PAYMENT_STATUS.UNPAID : PAYMENT_STATUS.PAID;
        await setPaymentStatus(db, order, to, actor);
        onApplied?.([order.id], { paymentStatus: to });
        onMoneyChanged?.();
      }),
    [run, actor, onApplied, onMoneyChanged],
  );

  return { busyId, changeStatus, togglePaid };
}
