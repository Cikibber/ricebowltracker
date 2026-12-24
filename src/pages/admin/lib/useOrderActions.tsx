import { useCallback, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { db } from '../../../firebase';
import { useAuth } from '../../../hooks/useAuth';
import { useOrders } from '../../../hooks/useOrders';
import { setOrderStatus, setPaymentStatus, type Order } from '../../../lib/orders';
import { PAYMENT_STATUS, canTransition, type OrderStatus } from '../../../shared/constants';
import { errorText } from './orderMeta';

const UNDO_MS = 8000;

/** The one step back out of a finished status, offered right after the tap. */
const WAY_BACK: Partial<Record<OrderStatus, { to: OrderStatus; label: string }>> = {
  Delivered: { to: 'Ready', label: 'Reopen' },
  Cancelled: { to: 'Pending', label: 'Restore' },
};

/** Status and payment changes with a busy flag per order, a way back, and visible errors. */
export function useOrderActions() {
  const { user } = useAuth();
  const { patchHistory } = useOrders();
  const showToast = useToast();
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());
  const actor = user?.uid ?? '';

  const run = useCallback(
    async (order: Order, work: () => Promise<void>) => {
      setBusyIds((ids) => new Set([...ids, order.id]));
      try {
        await work();
      } catch (err) {
        showToast({ body: errorText(err), type: 'error' });
      } finally {
        setBusyIds((ids) => new Set([...ids].filter((id) => id !== order.id)));
      }
    },
    [showToast],
  );

  const moveTo = useCallback(
    (order: Order, to: OrderStatus) =>
      run(order, async () => {
        await setOrderStatus(db, order, to, actor);
        patchHistory([order.id], { orderStatus: to });
      }),
    [run, actor, patchHistory],
  );

  const changeStatus = useCallback(
    (order: Order, to: OrderStatus) =>
      run(order, async () => {
        await setOrderStatus(db, order, to, actor);
        patchHistory([order.id], { orderStatus: to });
        const back = WAY_BACK[to];
        if (!back || !canTransition(to, back.to, order.source)) return;
        const dismiss = showToast({
          body: `${order.orderId} ${to.toLowerCase()}`,
          autoHideDuration: UNDO_MS,
          uniqueID: `status-${order.id}`,
          endContent: (
            <Button
              label={back.label}
              size="sm"
              onClick={() => {
                dismiss();
                void moveTo(order, back.to);
              }}
            />
          ),
        });
      }),
    [run, actor, patchHistory, showToast, moveTo],
  );

  const togglePaid = useCallback(
    (order: Order) =>
      run(order, async () => {
        const isPaying = order.paymentStatus !== PAYMENT_STATUS.PAID;
        const to = isPaying ? PAYMENT_STATUS.PAID : PAYMENT_STATUS.UNPAID;
        await setPaymentStatus(db, order, to, actor);
        patchHistory([order.id], { paymentStatus: to, paidAt: isPaying ? new Date() : null });
      }),
    [run, actor, patchHistory],
  );

  return { busyIds, changeStatus, togglePaid };
}
