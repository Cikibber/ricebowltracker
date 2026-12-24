import { Button } from '@astryxdesign/core/Button';
import { Divider } from '@astryxdesign/core/Divider';
import { Stack } from '@astryxdesign/core/Stack';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import { formatDateTime, formatRupiah, formatTime } from '../../../lib/format';
import type { Order } from '../../../lib/orders';
import { ORDER_STATUS, PAYMENT_STATUS, type OrderStatus } from '../../../shared';
import { nextStatus } from '../lib/queue';
import type { DrawerTask } from '../orders/OrderDrawer';
import { RowActions } from '../orders/RowActions';

const ADVANCE_LABEL: Partial<Record<OrderStatus, string>> = {
  Cooking: 'Start cooking',
  Ready: 'Mark ready',
  Delivered: 'Delivered',
};

interface Props {
  order: Order;
  isBusy: boolean;
  onStatus: (order: Order, to: OrderStatus) => void;
  onTogglePaid: (order: Order) => void;
  onOpen: (task: DrawerTask) => void;
  /** Show the date too, for orders that are not from today. */
  hasDate?: boolean;
}

function TicketTags({ order }: { order: Order }) {
  if (order.source !== 'donburix') return null;
  const type = order.orderType === 'dineIn' ? 'Dine-in' : order.orderType === 'takeaway' ? 'Takeaway' : '';
  return (
    <Stack direction="horizontal" gap={1} wrap="wrap">
      <Token label="DonburiX" size="sm" />
      {type && <Token label={type} size="sm" />}
      {order.arrived && <Token label="Arrived" size="sm" color="red" />}
    </Stack>
  );
}

function TicketActions({ order, isBusy, onStatus, onTogglePaid, onOpen }: Omit<Props, 'hasDate'>) {
  const next = nextStatus(order.orderStatus);
  if (!next) return null;
  const label = ADVANCE_LABEL[next] ?? next;
  return (
    <Stack direction="horizontal" gap={2} wrap="wrap">
      <Button label={label} variant="primary" isLoading={isBusy} onClick={() => onStatus(order, next)} />
      {next !== ORDER_STATUS.DELIVERED && (
        <Button label="Delivered" isDisabled={isBusy} onClick={() => onStatus(order, ORDER_STATUS.DELIVERED)} />
      )}
      <RowActions order={order} isBusy={isBusy} onStatus={onStatus} onTogglePaid={onTogglePaid} onOpen={onOpen} />
    </Stack>
  );
}

/** One kitchen ticket: what to cook, for whom, and the next tap. */
export function OrderTicket({ order, isBusy, onStatus, onTogglePaid, onOpen, hasDate = false }: Props) {
  const isPaid = order.paymentStatus === PAYMENT_STATUS.PAID;
  const isCancelled = order.orderStatus === ORDER_STATUS.CANCELLED;
  const isUnverified = order.source === 'donburix' && !isPaid;
  const notes = [order.spiceLevel !== 'Normal' ? order.spiceLevel : '', order.deliveryNotes].filter(Boolean);
  return (
    // Not a Section: that one cancels the page gutter, so tickets ran edge to edge on a phone.
    <Stack gap={3} paddingBlock={2}>
      <Stack as="article" aria-label={`${order.orderId}, ${order.customerName}`} gap={2}>
        <Stack direction="horizontal" gap={2} hAlign="between" wrap="wrap">
          <Text weight="bold">{order.orderId}</Text>
          <Text color="secondary" hasTabularNumbers>{hasDate ? formatDateTime(order.createdAt) : formatTime(order.createdAt)}</Text>
        </Stack>
        <TicketTags order={order} />
        <Text size="lg" weight="semibold">{order.customerName}</Text>
        <Stack as="ul" gap={0.5}>
          {order.items.map((i) => (
            <Text as="p" key={`${i.menuItemId}-${i.name}`} hasTabularNumbers>{`${i.qty}× ${i.name}`}</Text>
          ))}
        </Stack>
        {notes.length > 0 && <Text color="secondary">{notes.join('. ')}</Text>}
        <Stack direction="horizontal" gap={3} hAlign="between" vAlign="center" wrap="wrap">
          <Stack gap={0}>
            <Text weight="bold" hasTabularNumbers>{formatRupiah(order.totalAmount)}</Text>
            {isUnverified && <Text type="supporting" color="secondary">Total unverified until paid</Text>}
          </Stack>
          <Switch
            label="Paid"
            value={isPaid}
            isDisabled={isBusy || isCancelled}
            onChange={() => onTogglePaid(order)}
          />
        </Stack>
        <TicketActions order={order} isBusy={isBusy} onStatus={onStatus} onTogglePaid={onTogglePaid} onOpen={onOpen} />
      </Stack>
      <Divider />
    </Stack>
  );
}
