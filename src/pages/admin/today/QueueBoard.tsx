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
import type { DrawerTask } from '../orders/OrderDrawer';
import { RowActions } from '../orders/RowActions';
import { OrderTicket } from './OrderTicket';

const LANE_TITLE: Record<string, string> = { Pending: 'New', Cooking: 'Cooking', Ready: 'Ready' };

interface Props {
  groups: QueueGroups;
  /** Open orders from before today. */
  earlier: Order[];
  busyIds: ReadonlySet<string>;
  onStatus: (order: Order, to: OrderStatus) => void;
  onTogglePaid: (order: Order) => void;
  onOpen: (task: DrawerTask) => void;
}

type Actions = Omit<Props, 'groups' | 'earlier'>;

function DoneList({ orders, busyIds, ...actions }: { orders: Order[] } & Actions) {
  if (orders.length === 0) return null;
  return (
    <Collapsible defaultIsOpen={false} trigger={<Heading level={2}>{`Done today (${orders.length})`}</Heading>}>
      <List hasDividers density="compact">
        {orders.map((o) => (
          <ListItem
            key={o.id}
            label={`${o.orderId} ${o.customerName}`}
            align="start"
            description={
              <Stack gap={0}>
                <Text type="supporting" color="secondary">{`${formatTime(o.createdAt)}, ${itemsSummary(o)}`}</Text>
                <Text type="supporting" color="secondary" hasTabularNumbers hasStrikethrough={o.orderStatus === 'Cancelled'}>
                  {`${formatRupiah(o.totalAmount)}, ${o.paymentStatus}, ${o.orderStatus}`}
                </Text>
              </Stack>
            }
            endContent={<RowActions order={o} isBusy={busyIds.has(o.id)} {...actions} />}
          />
        ))}
      </List>
    </Collapsible>
  );
}

/** Collapsed, because a shop that never closes its orders would otherwise bury today's. */
function EarlierList({ orders, busyIds, ...actions }: { orders: Order[] } & Actions) {
  if (orders.length === 0) return null;
  return (
    <Collapsible defaultIsOpen={false} trigger={<Heading level={2}>{`Unfinished from earlier days (${orders.length})`}</Heading>}>
      {orders.map((o) => <OrderTicket key={o.id} order={o} isBusy={busyIds.has(o.id)} hasDate {...actions} />)}
    </Collapsible>
  );
}

/** The kitchen queue: New, then Cooking, then Ready, oldest ticket on top. */
export function QueueBoard({ groups, earlier, ...actions }: Props) {
  const { busyIds, onStatus, onTogglePaid, onOpen } = actions;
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
            <OrderTicket key={o.id} order={o} isBusy={busyIds.has(o.id)} onStatus={onStatus} onTogglePaid={onTogglePaid} onOpen={onOpen} />
          ))}
        </Stack>
      ))}
      <EarlierList orders={earlier} {...actions} />
      <DoneList orders={groups.done} {...actions} />
    </Stack>
  );
}
