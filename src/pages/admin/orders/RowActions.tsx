import { useState } from 'react';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { DropdownMenu, type DropdownMenuOption } from '@astryxdesign/core/DropdownMenu';
import { useToast } from '@astryxdesign/core/Toast';
import type { Order } from '../../../lib/orders';
import { ORDER_STATUS, ORDER_STATUS_LIST, PAYMENT_STATUS, canTransition, type OrderStatus } from '../../../shared';
import { copyText } from '../lib/download';
import { errorText, reminderLink, statusUrlOf } from '../lib/orderMeta';

interface Props {
  order: Order;
  isBusy: boolean;
  onStatus: (order: Order, to: OrderStatus) => Promise<void> | void;
  onTogglePaid: (order: Order) => Promise<void> | void;
}

function buildItems(order: Order, p: Props, copy: (url: string) => void, askCancel: () => void): DropdownMenuOption[] {
  const origin = window.location.origin;
  const moves = ORDER_STATUS_LIST.filter((s) => s !== ORDER_STATUS.CANCELLED && canTransition(order.orderStatus, s));
  const isPaid = order.paymentStatus === PAYMENT_STATUS.PAID;
  const isCancelled = order.orderStatus === ORDER_STATUS.CANCELLED;
  const reminder = !isPaid ? reminderLink(origin, order) : null;
  const statusUrl = statusUrlOf(origin, order);
  const items: DropdownMenuOption[] = [];
  if (moves.length > 0) {
    items.push({ type: 'section', title: 'Move to', items: moves.map((s) => ({ id: s, label: s, onClick: () => void p.onStatus(order, s) })) });
  }
  if (!isCancelled) items.push({ id: 'paid', label: isPaid ? 'Mark unpaid' : 'Mark paid', onClick: () => void p.onTogglePaid(order) });
  if (reminder) items.push({ id: 'remind', label: 'Send payment reminder', href: reminder, target: '_blank', rel: 'noopener noreferrer' });
  if (statusUrl) items.push({ id: 'copy', label: 'Copy status link', onClick: () => copy(statusUrl) });
  if (canTransition(order.orderStatus, ORDER_STATUS.CANCELLED)) {
    items.push({ type: 'divider' }, { id: 'cancel', label: 'Cancel order', variant: 'destructive', onClick: askCancel });
  }
  return items;
}

/** Per-row menu: status moves, payment, WhatsApp reminder, status link, cancel (confirmed). */
export function RowActions(props: Props) {
  const { order, isBusy, onStatus } = props;
  const [isConfirming, setIsConfirming] = useState(false);
  const showToast = useToast();

  function copy(url: string) {
    copyText(url)
      .then(() => showToast({ body: 'Status link copied' }))
      .catch((err: unknown) => showToast({ body: errorText(err), type: 'error' }));
  }

  const items = buildItems(order, props, copy, () => setIsConfirming(true));
  if (items.length === 0) return null;
  return (
    <>
      <DropdownMenu
        button={{ label: 'Actions', size: 'sm', isLoading: isBusy, tooltip: `Actions for ${order.orderId}` }}
        items={items}
        alignment="end"
        presentation="adaptive"
      />
      <AlertDialog
        isOpen={isConfirming}
        onOpenChange={setIsConfirming}
        title={`Cancel ${order.orderId}?`}
        description={
          order.source === 'donburix'
            ? 'The order stays on record but stops counting as a sale. Its reserved stock is released.'
            : 'The order stays on record but stops counting as a sale. This cannot be undone.'
        }
        actionLabel="Cancel order"
        cancelLabel="Keep order"
        onAction={async () => {
          setIsConfirming(false);
          await onStatus(order, ORDER_STATUS.CANCELLED);
        }}
      />
    </>
  );
}
