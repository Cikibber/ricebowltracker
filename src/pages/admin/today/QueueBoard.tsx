import { Collapsible } from '@astryxdesign/core/Collapsible';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Heading } from '@astryxdesign/core/Heading';
import { List, ListItem } from '@astryxdesign/core/List';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { formatRupiah, formatTime } from '../../../lib/format';
import type { Order } from '../../../lib/orders';
import type { OrderStatus } from '../../../shared';
import { itemsSummary } from '../lib/orderMeta';
import { QUEUE_STATUSES, type QueueGroups } from '../lib/queue';
import { OrderTicket } from './OrderTicket';

const LANE_TITLE: Record<string, string> = { Pending: 'New', Cooking: 'Cooking', Ready: 'Ready' };

interface Props {
  groups: QueueGroups;
  busyId: string | null;
  onStatus: (order: Order, to: OrderStatus) => void;
  onTogglePaid: (order: Order) => void;
}

function DoneList({ orders }: { orders: Order[] }) {
  if (orders.length === 0) return null;
  return (
    <Collapsible defaultIsOpen={false} trigger={<Heading level={2}>{`Done today (${orders.length})`}</Heading>}>
      <List hasDividers density="compact">
        {orders.map((o) => (
          <ListItem
            key={o.id}
            label={`${o.orderId} ${o.customerName}`}
            description={`${formatTime(o.createdAt)}, ${itemsSummary(o)}`}
            endContent={
              <Text color="secondary" hasTabularNumbers hasStrikethrough={o.orderStatus === 'Cancelled'}>
                {`${o.orderStatus} ${formatRupiah(o.totalAmount)}`}
              </Text>
            }
          />
        ))}
      </List>
    </Collapsible>
  );
}

/** The kitchen queue: New, then Cooking, then Ready, oldest ticket on top. */
export function QueueBoard({ groups, busyId, onStatus, onTogglePaid }: Props) {
  const openCount = QUEUE_STATUSES.reduce((n, s) => n + groups[s].length, 0);
  return (
    <Stack gap={6}>
      {openCount === 0 && (
        <EmptyState title="No open orders" description="New orders from DonburiX and the Orders page show up here." isCompact />
      )}
      {QUEUE_STATUSES.filter((s) => groups[s].length > 0).map((status) => (
        <Stack as="section" key={status} gap={1} aria-label={LANE_TITLE[status]}>
          <Heading level={2}>{`${LANE_TITLE[status]} (${groups[status].length})`}</Heading>
          {groups[status].map((o) => (
            <OrderTicket key={o.id} order={o} isBusy={busyId === o.id} onStatus={onStatus} onTogglePaid={onTogglePaid} />
          ))}
        </Stack>
      ))}
      <DoneList orders={groups.done} />
    </Stack>
  );
}
