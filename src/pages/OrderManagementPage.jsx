import { useState, useMemo } from 'react';
import {
  Title,
  Text,
  Group,
  TextInput,
  Textarea,
  NumberInput,
  SegmentedControl,
  Badge,
  Box,
  Paper,
  Stack,
  ActionIcon,
  Tooltip,
  Select,
  Button,
  Drawer,
  Divider,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { DatePickerInput } from '@mantine/dates';
import { notifications } from '@mantine/notifications';
import { DataTable } from 'mantine-datatable';
import {
  IconSearch,
  IconCheck,
  IconAlertCircle,
  IconSwitchHorizontal,
  IconCalendar,
  IconFlame,
  IconNote,
  IconChecks,
  IconPlus,
  IconReceipt,
  IconTrash,
  IconDownload,
} from '@tabler/icons-react';
import { useOrders } from '../hooks/useOrders';
import { useMenu } from '../hooks/useMenu';
import PaymentBadge from '../components/PaymentBadge';
import { formatCurrency, ORDER_STATUSES, countsAsRevenue } from '../data/utils';
import dayjs from 'dayjs';

// ─────────────────────────────────────────
// Shared dark input style
// ─────────────────────────────────────────
const darkInputStyles = {
  input: {
    background: 'rgba(255, 255, 255, 0.04)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    color: '#F5F5F5',
  },
  label: {
    color: '#A3A3A3',
    fontWeight: 600,
    fontSize: '0.8rem',
    marginBottom: 4,
  },
};

export default function OrderManagementPage() {
  const {
    orders,
    loading,
    error,
    historyLoading,
    historyExhausted,
    togglePaymentStatus,
    updateOrderStatus,
    markAllAsPaid,
    addOrder,
    deleteOrder,
    backfillPublicLookups,
    allTime,
    setAllTime,
    loadOlderOrders,
  } = useOrders();
  const { menuItems } = useMenu();

  const [markingAll, setMarkingAll] = useState(false);
  const [backfilling, setBackfilling] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Quick-fill quantity presets
  const QUICK_QTY = [1, 2, 5, 10];

  // ─────────────────────────────────────────
  // CSV Export (filtered view + TOTAL footer, scope-aware filename)
  // ─────────────────────────────────────────
  const handleExportCSV = () => {
    const rows = filteredOrders.map((o) => ({
      'Order ID': o.orderId || '',
      'Date': dayjs(o.createdAt).format('YYYY-MM-DD HH:mm'),
      'Customer Name': o.customerName || '',
      'Items': (o.items || []).map((i) => `${i.name} x${i.qty}`).join('; '),
      'Total (IDR)': o.totalAmount || 0,
      'Payment Status': o.paymentStatus || '',
      'Order Status': o.orderStatus || '',
      'Spice Level': o.spiceLevel || '',
      'Notes': o.deliveryNotes || '',
    }));

    if (rows.length === 0) return;

    const headers = Object.keys(rows[0]);
    const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const csvLines = [
      headers.join(','),
      ...rows.map((row) => headers.map((h) => esc(row[h])).join(',')),
      // TOTAL row for accounting reconciliation
      ['', '', '', '', totalFilteredRevenue, '', '', '', ''].map(esc).join(',').replace(/^"",/, '"TOTAL",'),
    ];
    const csvContent = csvLines.join('\n');

    const tag = allTime ? 'alltime' : 'last30d';
    const range = (rangeStart || rangeEnd)
      ? `_${[rangeStart, rangeEnd].filter(Boolean).map((d) => dayjs(d).format('YYYYMMDD')).join('-')}`
      : '';
    const stamp = dayjs().format('YYYYMMDD-HHmm');

    const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ricebowl-orders-${tag}${range}-${stamp}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('All');
  const [rangeStart, setRangeStart] = useState(null);
  const [rangeEnd, setRangeEnd] = useState(null);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  // ─────────────────────────────────────────
  // New Order Form (Mantine useForm)
  // ─────────────────────────────────────────
  const form = useForm({
    initialValues: {
      customerName: '',
      items: [{ menuItemId: '', qty: 1 }],
      totalAmount: 0,
      paymentStatus: 'Unpaid',
      orderStatus: 'Pending',
      spiceLevel: 'Normal',
      deliveryNotes: '',
      discountCode: '',
    },
    validate: {
      customerName: (v) => (v.trim().length < 1 ? 'Customer name is required' : null),
      totalAmount: (v) => (v <= 0 ? 'Total must be greater than 0' : null),
      items: {
        menuItemId: (v) => (!v ? 'Select a menu item' : null),
        qty: (v) => (v < 1 ? 'Qty must be at least 1' : null),
      },
    },
  });

  // Menu items as Select data
  const menuSelectData = useMemo(
    () =>
      menuItems
        .filter((m) => m.isAvailable)
        .map((m) => ({ value: m.id, label: `${m.name} — ${formatCurrency(m.price)}` })),
    [menuItems]
  );

  // Auto-calc total when items change
  const recalcTotal = (items) => {
    let total = 0;
    items.forEach((item) => {
      const menu = menuItems.find((m) => m.id === item.menuItemId);
      if (menu) total += menu.price * (item.qty || 1);
    });
    form.setFieldValue('totalAmount', total);
  };

  const handleAddItem = () => {
    form.insertListItem('items', { menuItemId: '', qty: 1 });
  };

  const handleRemoveItem = (index) => {
    form.removeListItem('items', index);
    // Recalculate after React processes the removal
    setTimeout(() => recalcTotal(form.getValues().items), 0);
  };

  // ─────────────────────────────────────────
  // Submit new order
  // ─────────────────────────────────────────
  const handleSubmit = async (values) => {
    setSubmitting(true);
    try {
      // Map form item IDs to actual item data
      const orderItems = values.items
        .filter((i) => i.menuItemId)
        .map((i) => {
          const menu = menuItems.find((m) => m.id === i.menuItemId);
          return {
            menuItemId: i.menuItemId,
            name: menu?.name ?? 'Unknown Item',
            qty: i.qty,
            price: menu?.price ?? 0,
          };
        });

      await addOrder({
        customerName: values.customerName.trim(),
        items: orderItems,
        totalAmount: values.totalAmount,
        paymentStatus: values.paymentStatus,
        orderStatus: values.orderStatus,
        spiceLevel: values.spiceLevel,
        deliveryNotes: values.deliveryNotes.trim(),
        discountCode: values.discountCode.trim() || null,
      });

      notifications.show({
        title: 'Order Created!',
        message: `New order for ${values.customerName} has been saved`,
        color: 'teal',
        icon: <IconCheck size={18} />,
      });

      form.reset();
      setDrawerOpen(false);
    } catch (createErr) {
      notifications.show({
        title: 'Error',
        message: createErr?.code === 'permission-denied'
          ? 'Firestore denied the write. Check rules + sign-in.'
          : 'Failed to create order. Please try again.',
        color: 'red',
        icon: <IconAlertCircle size={18} />,
      });
    } finally {
      setSubmitting(false);
    }
  };

  // ─────────────────────────────────────────
  // Filters + totals (plain computation — no manual memo, so the
  // React Compiler can auto-memoize; lists here are small)
  // ─────────────────────────────────────────
  const rangeStartKey = rangeStart ? dayjs(rangeStart).format('YYYY-MM-DD') : '';
  const rangeEndKey = rangeEnd ? dayjs(rangeEnd).format('YYYY-MM-DD') : '';

  let filteredOrders = orders;

  // Search by customer name only (name-based tracking)
  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase().trim();
    filteredOrders = filteredOrders.filter(
      (o) => (o.customerName || '').toLowerCase().includes(q)
    );
  }

  // Payment status
  if (paymentFilter !== 'All') {
    filteredOrders = filteredOrders.filter((o) => o.paymentStatus === paymentFilter);
  }

  // Date range (start/end inclusive)
  // Auto-suggest history when the range reaches older than the 30-day window
  const rangeNeedsHistory = Boolean(
    allTime === false && (
      (rangeStartKey && dayjs(rangeStartKey).isBefore(dayjs().subtract(30, 'day').startOf('day'))) ||
      (rangeEndKey && dayjs(rangeEndKey).isBefore(dayjs().subtract(30, 'day').startOf('day')))
    )
  );
  if (rangeStartKey || rangeEndKey) {
    const start = rangeStartKey ? dayjs(rangeStartKey).startOf('day') : null;
    const end = rangeEndKey ? dayjs(rangeEndKey).endOf('day') : null;
    filteredOrders = filteredOrders.filter((o) => {
      const d = dayjs(o.createdAt);
      if (start && d.isBefore(start)) return false;
      if (end && d.isAfter(end)) return false;
      return true;
    });
  }

  const totalFilteredRevenue = filteredOrders.filter(countsAsRevenue).reduce((sum, o) => sum + (o.totalAmount || 0), 0);

  // Handle date filter change (range picker returns [start, end])
  const handleDateFilterChange = (val) => {
    const [s, e] = Array.isArray(val) ? val : [val, val];
    setRangeStart(s ?? null);
    setRangeEnd(e ?? null);
    setPage(1);
  };

  // Pagination
  const paginatedOrders = filteredOrders.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  const handleTogglePayment = async (order) => {
    try {
      await togglePaymentStatus(order);
      notifications.show({
        title: 'Payment Updated',
        message: `${order.customerName}'s status changed to ${
          order.paymentStatus === 'Paid' ? 'Unpaid' : 'Paid'
        }`,
        color: order.paymentStatus === 'Paid' ? 'orange' : 'teal',
        icon: order.paymentStatus === 'Paid' ? <IconAlertCircle size={18} /> : <IconCheck size={18} />,
      });
    } catch {
      notifications.show({
        title: 'Error',
        message: 'Failed to update payment status',
        color: 'red',
      });
    }
  };

  const handleStatusChange = async (order, newStatus) => {
    try {
      await updateOrderStatus(order, newStatus);
      notifications.show({
        title: 'Status Updated',
        message: `Order ${order.orderId} is now ${newStatus}`,
        color: 'blue',
      });
    } catch {
      notifications.show({
        title: 'Error',
        message: 'Failed to update order status',
        color: 'red',
      });
    }
  };

  // Batch acts on the FILTERED view so the toast scope always matches reality.
  const handleMarkAllPaid = async () => {
    const unpaid = filteredOrders.filter((o) => o.paymentStatus === 'Unpaid');
    if (unpaid.length === 0) {
      notifications.show({
        title: 'Nothing to update',
        message: 'No unpaid orders in the current view',
        color: 'blue',
      });
      return;
    }
    if (!window.confirm(`Mark ${unpaid.length} unpaid order(s) in the current view as Paid?`)) return;

    setMarkingAll(true);
    try {
      const count = await markAllAsPaid(unpaid);
      notifications.show({
        title: 'Marked as Paid!',
        message: `${count} order(s) in current view marked as Paid`,
        color: 'teal',
        icon: <IconChecks size={18} />,
      });
    } catch {
      notifications.show({
        title: 'Error',
        message: 'Failed to mark as paid',
        color: 'red',
      });
    } finally {
      setMarkingAll(false);
    }
  };

  const handleBackfill = async () => {
    setBackfilling(true);
    try {
      const count = await backfillPublicLookups();
      notifications.show({
        title: 'Lookups Synced',
        message: `${count} order(s) synced to public lookup`,
        color: 'teal',
        icon: <IconCheck size={18} />,
      });
    } catch {
      notifications.show({
        title: 'Sync Failed',
        message: 'Failed to sync public lookups',
        color: 'red',
      });
    } finally {
      setBackfilling(false);
    }
  };

  const handleDeleteOrder = async (order) => {
    if (!window.confirm(`Delete order ${order.orderId} for "${order.customerName}"?\n\nThis action cannot be undone.`)) return;
    try {
      await deleteOrder(order);
      notifications.show({
        title: 'Order Deleted',
        message: `Order ${order.orderId} has been removed`,
        color: 'red',
        icon: <IconTrash size={18} />,
      });
    } catch {
      notifications.show({
        title: 'Error',
        message: 'Failed to delete order',
        color: 'red',
        icon: <IconAlertCircle size={18} />,
      });
    }
  };

  // ═════════════════════════════════════════
  // RENDER
  // ═════════════════════════════════════════
  return (
    <div>
      {/* ─── New Order Drawer ─── */}
      <Drawer
        opened={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={
          <Group gap="sm">
            <Box
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: 'linear-gradient(135deg, #FFB300, #FF8F00)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <IconReceipt size={20} color="#141414" />
            </Box>
            <div>
              <Text fw={700} size="lg">New Order</Text>
              <Text size="xs" c="dimmed">Fill in the details below</Text>
            </div>
          </Group>
        }
        position="right"
        size="md"
        overlayProps={{ backgroundOpacity: 0.6, blur: 4 }}
        styles={{
          header: {
            background: '#1A1A1A',
            borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
            padding: '16px 24px',
          },
          body: {
            background: '#1A1A1A',
            padding: '24px',
          },
          content: {
            background: '#1A1A1A',
          },
        }}
      >
        <form onSubmit={form.onSubmit(handleSubmit)}>
          <Stack gap="md">
            {/* Customer Name */}
            <TextInput
              label="Customer Name"
              placeholder="Enter customer name"
              required
              withAsterisk
              styles={darkInputStyles}
              {...form.getInputProps('customerName')}
            />

            <Divider
              label="Menu Items"
              labelPosition="left"
              color="dark.4"
              styles={{ label: { color: '#A3A3A3', fontWeight: 600, fontSize: '0.8rem' } }}
            />

            {/* Dynamic Item Rows */}
            {form.getValues().items.map((item, index) => (
              <Stack key={index} gap="xs">
                <Group gap="xs" align="flex-end" wrap="nowrap">
                  <Select
                    placeholder="Select item"
                    data={menuSelectData}
                    searchable
                    style={{ flex: 1 }}
                    styles={darkInputStyles}
                    {...form.getInputProps(`items.${index}.menuItemId`)}
                    onChange={(val) => {
                      form.setFieldValue(`items.${index}.menuItemId`, val);
                      const updated = [...form.getValues().items];
                      updated[index].menuItemId = val;
                      recalcTotal(updated);
                    }}
                  />
                  <NumberInput
                    placeholder="Qty"
                    min={1}
                    max={99}
                    w={72}
                    styles={darkInputStyles}
                    {...form.getInputProps(`items.${index}.qty`)}
                    onChange={(val) => {
                      form.setFieldValue(`items.${index}.qty`, val);
                      const updated = [...form.getValues().items];
                      updated[index].qty = val;
                      recalcTotal(updated);
                    }}
                  />
                  {form.getValues().items.length > 1 && (
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      size="lg"
                      onClick={() => handleRemoveItem(index)}
                    >
                      <IconTrash size={16} />
                    </ActionIcon>
                  )}
                </Group>
                {/* Quick-fill quantity buttons */}
                <Group gap={6}>
                  <Text size="xs" c="dimmed" fw={600}>Qty:</Text>
                  {QUICK_QTY.map((q) => (
                    <Button
                      key={q}
                      variant={form.getValues().items[index]?.qty === q ? 'filled' : 'light'}
                      color="amber"
                      size="compact-xs"
                      onClick={() => {
                        form.setFieldValue(`items.${index}.qty`, q);
                        const updated = [...form.getValues().items];
                        updated[index].qty = q;
                        recalcTotal(updated);
                      }}
                      style={{
                        minWidth: 36,
                        fontWeight: 700,
                        ...(form.getValues().items[index]?.qty === q
                          ? { color: '#141414' }
                          : {}),
                      }}
                    >
                      {q}
                    </Button>
                  ))}
                </Group>
              </Stack>
            ))}

            <Button
              variant="subtle"
              color="amber"
              size="xs"
              leftSection={<IconPlus size={14} />}
              onClick={handleAddItem}
              style={{ alignSelf: 'flex-start' }}
            >
              Add another item
            </Button>

            <Divider color="dark.4" />

            {/* Total Amount */}
            <NumberInput
              label="Total Amount (IDR)"
              placeholder="0"
              required
              withAsterisk
              min={0}
              thousandSeparator="."
              decimalSeparator=","
              prefix="Rp "
              styles={darkInputStyles}
              {...form.getInputProps('totalAmount')}
            />

            {/* Payment Status & Order Status */}
            <Group grow gap="md">
              <Select
                label="Payment Status"
                data={['Unpaid', 'Paid']}
                styles={darkInputStyles}
                {...form.getInputProps('paymentStatus')}
              />
              <Select
                label="Order Status"
                data={ORDER_STATUSES}
                styles={darkInputStyles}
                {...form.getInputProps('orderStatus')}
              />
            </Group>

            {/* Spice Level */}
            <Select
              label="Spice Level"
              data={['Normal', 'Spicy', 'Extra Spicy']}
              leftSection={<IconFlame size={16} />}
              styles={darkInputStyles}
              {...form.getInputProps('spiceLevel')}
            />

            {/* Delivery Notes */}
            <Textarea
              label="Delivery Notes"
              placeholder="Any special instructions..."
              autosize
              minRows={2}
              maxRows={4}
              styles={darkInputStyles}
              {...form.getInputProps('deliveryNotes')}
            />

            {/* Discount Code */}
            <TextInput
              label="Discount Code"
              placeholder="Optional"
              styles={darkInputStyles}
              {...form.getInputProps('discountCode')}
            />

            <Divider color="dark.4" />

            {/* Submit */}
            <Button
              type="submit"
              size="md"
              loading={submitting}
              fullWidth
              style={{
                background: 'linear-gradient(135deg, #FFB300, #FF8F00)',
                color: '#141414',
                fontWeight: 700,
                border: 'none',
              }}
            >
              Create Order
            </Button>
          </Stack>
        </form>
      </Drawer>

      {/* ─── Header ─── */}
      <Group justify="space-between" align="flex-end" mb="md" wrap="wrap">
        <div>
          <Text size="xs" tt="uppercase" fw={700} c="dimmed" style={{ letterSpacing: '0.1em' }}>
            Management
          </Text>
          <Title order={2} fw={800} mt={4}>
            <Text
              span
              style={{
                background: 'linear-gradient(135deg, #FFFDF7, #FFE082)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              Orders
            </Text>
          </Title>
        </div>
        <Group gap="xs" wrap="wrap">
          <Badge variant="light" color="amber" size="lg">
            Total: {formatCurrency(totalFilteredRevenue)}
          </Badge>
          <Badge variant="light" color="teal" size="lg">
            {filteredOrders.filter((o) => o.paymentStatus === 'Paid').length} Paid
          </Badge>
          <Badge variant="light" color="red" size="lg">
            {filteredOrders.filter((o) => o.paymentStatus === 'Unpaid').length} Unpaid
          </Badge>
          <Badge variant="outline" color={allTime ? 'amber' : 'gray'} size="lg">
            {allTime ? 'All-Time Mode' : 'Last 30 Days'}
          </Badge>
        </Group>
      </Group>

      {/* ─── Firestore error banner (rules / index failures are loud) ─── */}
      {error && (
        <Paper px="md" py="sm" radius="md" mb="md" style={{ background: 'rgba(255,107,107,0.08)', border: '1px solid rgba(255,107,107,0.3)' }}>
          <Group gap="xs" wrap="wrap">
            <IconAlertCircle size={16} color="#FF6B6B" />
            <Text size="sm" fw={600} c="#FF8A80">
              {error?.code === 'permission-denied'
                ? 'Firestore denied access — check rules and admin sign-in.'
                : error?.code === 'failed-precondition'
                  ? 'Missing Firestore composite index — deploy firestore.indexes.json.'
                  : `Failed to load orders (${error?.code || 'unknown error'}).`}
            </Text>
          </Group>
        </Paper>
      )}

      {/* ─── Action Buttons ─── */}
      <Group mb="md" gap="sm">
        <Button
          size="md"
          leftSection={<IconPlus size={18} />}
          onClick={() => setDrawerOpen(true)}
          style={{
            background: 'linear-gradient(135deg, #FFB300, #FF8F00)',
            color: '#141414',
            fontWeight: 700,
            border: 'none',
          }}
        >
          New Order
        </Button>
        <Button
          variant="light"
          color="teal"
          size="md"
          leftSection={<IconChecks size={18} />}
          loading={markingAll}
          onClick={handleMarkAllPaid}
          style={{
            border: '1px solid rgba(45, 212, 168, 0.2)',
          }}
        >
          Mark View as Paid
        </Button>
        <Button
          variant="light"
          color="blue"
          size="md"
          leftSection={<IconDownload size={18} />}
          onClick={handleExportCSV}
          disabled={filteredOrders.length === 0}
          style={{
            border: '1px solid rgba(100, 181, 246, 0.2)',
          }}
        >
          Export CSV
        </Button>
        <Button
          variant="subtle"
          color="gray"
          size="md"
          loading={backfilling}
          onClick={handleBackfill}
        >
          Sync Public Lookups
        </Button>
      </Group>

      {/* ─── Accounting Mode Banner ─── */}
      {allTime && (
        <Paper
          px="md"
          py="xs"
          radius="md"
          mb="md"
          style={{
            background: 'rgba(255, 179, 0, 0.08)',
            border: '1px solid rgba(255, 179, 0, 0.25)',
          }}
        >
          <Group justify="space-between" wrap="wrap">
            <Group gap="xs">
              <Badge color="amber" variant="filled" size="sm">
                Accounting Mode Active
              </Badge>
              <Text size="xs" c="#FFE082" fw={500}>
                Live last-30-day window + on-demand history pages. Load older pages or export CSV to reconcile.
              </Text>
            </Group>
            <Button
              variant="subtle"
              color="amber"
              size="compact-xs"
              onClick={() => {
                setAllTime(false);
                setRangeStart(null);
                setRangeEnd(null);
                setPage(1);
              }}
            >
              Reset to 30 Days (Fast Mode)
            </Button>
          </Group>
        </Paper>
      )}

      {/* ─── Filters ─── */}
      <Paper
        p="md"
        radius="lg"
        mb="md"
        style={{
          background: 'rgba(255, 255, 255, 0.03)',
          border: '1px solid rgba(255, 255, 255, 0.06)',
        }}
      >
        <Group gap="md" wrap="wrap">
          <TextInput
            placeholder="Search by customer name..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.currentTarget.value);
              setPage(1);
            }}
            leftSection={<IconSearch size={16} />}
            style={{ flex: 1, minWidth: 200 }}
            styles={{
              input: {
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                color: '#F5F5F5',
              },
            }}
          />
          
          {/* Time Range Toggle */}
          <SegmentedControl
            value={allTime ? 'All' : '30Days'}
            onChange={(val) => {
              setAllTime(val === 'All');
              setPage(1);
            }}
            data={[
              { label: 'Last 30 Days', value: '30Days' },
              { label: 'All-Time (Accounting)', value: 'All' }
            ]}
            color="amber"
            size="sm"
            styles={{
              root: {
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.06)',
              },
            }}
          />

          <SegmentedControl
            value={paymentFilter}
            onChange={(val) => {
              setPaymentFilter(val);
              setPage(1);
            }}
            data={['All', 'Paid', 'Unpaid']}
            color="amber"
            size="sm"
            styles={{
              root: {
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.06)',
              },
            }}
          />
          <DatePickerInput
            type="range"
            placeholder="Date range"
            value={[rangeStart, rangeEnd]}
            onChange={handleDateFilterChange}
            clearable
            leftSection={<IconCalendar size={16} />}
            w={260}
            styles={{
              input: {
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                color: '#F5F5F5',
              },
            }}
          />
        </Group>
        {rangeNeedsHistory && (
          <Group gap="xs" mt="sm" wrap="wrap">
            <IconAlertCircle size={14} color="#FFB300" />
            <Text size="xs" c="#FFE082">
              Range reaches older than 30 days — enable All-Time mode, then load history pages.
            </Text>
            <Button variant="subtle" color="amber" size="compact-xs" onClick={() => { setAllTime(true); setPage(1); }}>
              Enable All-Time
            </Button>
          </Group>
        )}
      </Paper>

      {/* ─── Data Table ─── */}
      <Paper
        radius="lg"
        style={{
          background: 'rgba(255, 255, 255, 0.02)',
          border: '1px solid rgba(255, 255, 255, 0.06)',
          overflow: 'hidden',
        }}
      >
        <DataTable
          withTableBorder={false}
          borderRadius="lg"
          highlightOnHover
          minHeight={300}
          fetching={loading}
          records={paginatedOrders}
          totalRecords={filteredOrders.length}
          recordsPerPage={PAGE_SIZE}
          page={page}
          onPageChange={setPage}
          paginationActiveBackgroundColor="amber"
          noRecordsText="No orders found"
          columns={[
            {
              accessor: 'customerName',
              title: 'Customer',
              width: 180,
              render: (order) => (
                <Text size="sm" fw={700}>
                  {order.customerName || 'Unknown Customer'}
                </Text>
              ),
            },
            {
              accessor: 'orderId',
              title: 'Ref #',
              width: 100,
              render: (order) => (
                <Text size="xs" c="dimmed" style={{ fontFamily: 'monospace' }}>
                  {order.orderId || '—'}
                </Text>
              ),
            },
            {
              accessor: 'items',
              title: 'Items',
              width: 220,
              render: (order) => (
                <Stack gap={2}>
                {(order.items || []).map((item, idx) => (
                    <Group gap={4} key={idx} wrap="nowrap">
                      <Text size="xs" c="dimmed" truncate="end">
                        {item.name || 'Unknown Item'}
                      </Text>
                      <Badge size="xs" variant="light" color="gray">
                        ×{item.qty || 1}
                      </Badge>
                    </Group>
                  ))}
                </Stack>
              ),
            },
            {
              accessor: 'spiceLevel',
              title: 'Spice',
              width: 100,
              textAlign: 'center',
              render: (order) => {
                const level = order.spiceLevel || 'Normal';
                const colorMap = { Mild: 'green', Normal: 'blue', Spicy: 'orange', 'Extra Spicy': 'red' };
                return (
                  <Badge size="xs" variant="light" color={colorMap[level] || 'gray'}
                    leftSection={<IconFlame size={10} />}
                  >
                    {level}
                  </Badge>
                );
              },
            },
            {
              accessor: 'deliveryNotes',
              title: 'Notes',
              width: 120,
              render: (order) => {
                const notes = order.deliveryNotes || '';
                return notes ? (
                  <Tooltip label={notes} multiline w={220} withArrow>
                    <Group gap={4} wrap="nowrap" style={{ cursor: 'help' }}>
                      <IconNote size={14} color="#737373" />
                      <Text size="xs" c="dimmed" truncate="end" maw={80}>{notes}</Text>
                    </Group>
                  </Tooltip>
                ) : (
                  <Text size="xs" c="dimmed">—</Text>
                );
              },
            },
            {
              accessor: 'totalAmount',
              title: 'Total',
              width: 130,
              textAlign: 'right',
              render: (order) => (
                <Text size="sm" fw={700} className="gradient-text">
                  {formatCurrency(order.totalAmount || 0)}
                </Text>
              ),
            },
            {
              accessor: 'paymentStatus',
              title: 'Payment',
              width: 130,
              textAlign: 'center',
              render: (order) => (
                <Group gap="xs" justify="center" wrap="nowrap">
                  <PaymentBadge status={order.paymentStatus || 'Unpaid'} size="sm" />
                  <Tooltip label={`Toggle to ${order.paymentStatus === 'Paid' ? 'Unpaid' : 'Paid'}`}>
                    <ActionIcon
                      variant="subtle"
                      color={order.paymentStatus === 'Paid' ? 'teal' : 'red'}
                      size="sm"
                      onClick={() => handleTogglePayment(order)}
                    >
                      <IconSwitchHorizontal size={14} />
                    </ActionIcon>
                  </Tooltip>
                </Group>
              ),
            },
            {
              accessor: 'orderStatus',
              title: 'Status',
              width: 140,
              render: (order) => (
                <Select
                  value={order.orderStatus || 'Pending'}
                  onChange={(val) => handleStatusChange(order, val)}
                  data={ORDER_STATUSES}
                  size="xs"
                  variant="filled"
                  checkIconPosition="right"
                  comboboxProps={{ withinPortal: true }}
                  styles={{
                    input: {
                      background:
                        order.orderStatus === 'Delivered'
                          ? 'rgba(45, 212, 168, 0.1)'
                          : order.orderStatus === 'Cooking'
                          ? 'rgba(255, 179, 0, 0.1)'
                          : 'rgba(255, 255, 255, 0.04)',
                      border: 'none',
                      color: '#F5F5F5',
                      fontWeight: 600,
                      fontSize: '0.75rem',
                    },
                  }}
                />
              ),
            },
            {
              accessor: 'createdAt',
              title: 'Date',
              width: 140,
              render: (order) => (
                <Text size="xs" c="dimmed">
                  {dayjs(order.createdAt).format('DD MMM, HH:mm')}
                </Text>
              ),
            },
            {
              accessor: 'actions',
              title: '',
              width: 50,
              textAlign: 'center',
              render: (order) => (
                <Tooltip label="Delete order" withArrow>
                  <ActionIcon
                    variant="subtle"
                    color="red"
                    size="sm"
                    onClick={() => handleDeleteOrder(order)}
                  >
                    <IconTrash size={15} />
                  </ActionIcon>
                </Tooltip>
              ),
            },
          ]}
          rowStyle={(record) => ({
            background:
              record.paymentStatus === 'Unpaid'
                ? 'rgba(255, 107, 107, 0.02)'
                : 'transparent',
          })}
          styles={{
            header: {
              background: 'rgba(255, 255, 255, 0.03)',
              borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
            },
            table: {
              '& thead th': {
                color: '#737373',
                fontWeight: 700,
                fontSize: '0.7rem',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
              },
              '& tbody tr td': {
                borderBottom: '1px solid rgba(255, 255, 255, 0.03)',
              },
            },
            pagination: {
              background: 'rgba(255, 255, 255, 0.02)',
              borderTop: '1px solid rgba(255, 255, 255, 0.06)',
            },
          }}
        />
      </Paper>

      {/* ─── On-demand history (all-time mode only, 100 rows/page) ─── */}
      {allTime && (
        <Group justify="center" mt="md">
          {historyExhausted ? (
            <Text size="xs" c="dimmed">All history loaded ({orders.length} orders in view).</Text>
          ) : (
            <Button
              variant="light"
              color="amber"
              size="sm"
              loading={historyLoading}
              onClick={loadOlderOrders}
            >
              Load Older Orders (100 more)
            </Button>
          )}
        </Group>
      )}
    </div>
  );
}
