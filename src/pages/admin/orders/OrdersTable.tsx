import { List, ListItem } from '@astryxdesign/core/List';
import { Stack } from '@astryxdesign/core/Stack';
import { Table, pixel, proportional, type TableColumn } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { formatDateTime, formatRupiah } from '../../../lib/format';
import type { Order } from '../../../lib/orders';
import type { OrderStatus } from '../../../shared';
import { PHONE_QUERY } from '../components/phoneQuery';
import { itemsSummary } from '../lib/orderMeta';
import type { DrawerTask } from './OrderDrawer';
import { RowActions } from './RowActions';

type Row = { id: string; order: Order };

interface Props {
  orders: Order[];
  busyIds: ReadonlySet<string>;
  onStatus: (order: Order, to: OrderStatus) => Promise<void> | void;
  onTogglePaid: (order: Order) => Promise<void> | void;
  onOpen: (task: DrawerTask) => void;
}

function TotalCell({ order }: { order: Order }) {
  const isUnverified = order.source === 'donburix' && order.paymentStatus !== 'Paid';
  return (
    <Stack gap={0}>
      <Text hasTabularNumbers hasStrikethrough={order.orderStatus === 'Cancelled'}>{formatRupiah(order.totalAmount)}</Text>
      {isUnverified && <Text type="supporting" color="secondary">Unverified</Text>}
    </Stack>
  );
}

function columns(p: Props): TableColumn<Row>[] {
  return [
    { key: 'ref', header: 'Ref', width: pixel(150), renderCell: ({ order }) => <Text weight="bold">{order.orderId}</Text> },
    { key: 'time', header: 'Time', width: pixel(120), renderCell: ({ order }) => <Text hasTabularNumbers>{formatDateTime(order.createdAt)}</Text> },
    { key: 'customer', header: 'Customer', renderCell: ({ order }) => <Text>{order.customerName}</Text> },
    { key: 'items', header: 'Items', width: proportional(2), renderCell: ({ order }) => <Text>{itemsSummary(order)}</Text> },
    { key: 'total', header: 'Total', align: 'end', width: pixel(120), renderCell: ({ order }) => <TotalCell order={order} /> },
    { key: 'payment', header: 'Payment', width: pixel(90), renderCell: ({ order }) => <Text>{order.paymentStatus}</Text> },
    { key: 'status', header: 'Status', width: pixel(100), renderCell: ({ order }) => <Text>{order.orderStatus}</Text> },
    {
      key: 'actions', header: 'Actions', width: pixel(120), resizable: false,
      renderCell: ({ order }) => (
        <RowActions order={order} isBusy={p.busyIds.has(order.id)} onStatus={p.onStatus} onTogglePaid={p.onTogglePaid} onOpen={p.onOpen} />
      ),
    },
  ];
}

/** Table on wide screens; a divided list on phones, where eight columns cannot fit. */
export function OrdersTable(p: Props) {
  const isPhone = useMediaQuery(PHONE_QUERY);
  if (isPhone) {
    return (
      <List hasDividers edge="flush">
        {p.orders.map((o) => (
          <ListItem
            key={o.id}
            align="start"
            label={`${o.orderId} ${o.customerName}`}
            description={
              <Text type="supporting" color="secondary">
                {`${formatDateTime(o.createdAt)}. ${itemsSummary(o)}. ${formatRupiah(o.totalAmount)}, ${o.paymentStatus}, ${o.orderStatus}`}
              </Text>
            }
            endContent={<RowActions order={o} isBusy={p.busyIds.has(o.id)} onStatus={p.onStatus} onTogglePaid={p.onTogglePaid} onOpen={p.onOpen} />}
          />
        ))}
      </List>
    );
  }
  return (
    <Table<Row>
      data={p.orders.map((order) => ({ id: order.id, order }))}
      columns={columns(p)}
      idKey="id"
      density="compact"
      hasHover
      verticalAlign="top"
    />
  );
}
