import dayjs from 'dayjs';

// ═══════════════════════════════════════════
// FORMAT: Indonesian Rupiah
// ═══════════════════════════════════════════
export function formatCurrency(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

// ═══════════════════════════════════════════
// FORMAT: Human-readable order ID
// RB-MMDD-NNN
// ═══════════════════════════════════════════
export function generateOrderId(date, sequenceNumber) {
  const d = dayjs(date);
  const mm = d.format('MM');
  const dd = d.format('DD');
  const seq = String(sequenceNumber).padStart(3, '0');
  return `RB-${mm}${dd}-${seq}`;
}

// ═══════════════════════════════════════════
// STATUS: shared with the DonburiX app (Ready, Cancelled come from it)
// ═══════════════════════════════════════════
export const ORDER_STATUSES = ['Pending', 'Cooking', 'Ready', 'Delivered', 'Cancelled'];

/** Cancelled orders are kept for the record but never count as sales. */
export function countsAsRevenue(order) {
  return order?.orderStatus !== 'Cancelled';
}

// ═══════════════════════════════════════════
// CHART: Build weekly data from orders
// ═══════════════════════════════════════════
export function getWeeklyChartData(orders) {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const date = dayjs().subtract(i, 'day');
    const dateStr = date.format('YYYY-MM-DD');
    const dayLabel = date.format('ddd');

    const dayOrders = (orders || []).filter(countsAsRevenue).filter((o) => {
      const created = o.createdAt instanceof Date
        ? o.createdAt
        : o.createdAt?.toDate?.() || o.createdAt;
      return dayjs(created).format('YYYY-MM-DD') === dateStr;
    });

    const revenue = dayOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
    const count = dayOrders.length;

    days.push({
      day: dayLabel,
      date: dateStr,
      revenue,
      orders: count,
    });
  }
  return days;
}

// ═══════════════════════════════════════════
// DEFAULTS: Safe field defaults for backward
// compatibility with older Firestore documents
// ═══════════════════════════════════════════

/** Apply safe defaults to a menu document from Firestore */
export function normalizeMenuItem(doc) {
  return {
    id: doc.id ?? '',
    name: doc.name ?? 'Unnamed Item',
    description: doc.description ?? '',
    price: typeof doc.price === 'number' ? doc.price : 0,
    imagePath: doc.imagePath ?? '',
    category: doc.category ?? 'Uncategorized',
    isAvailable: typeof doc.isAvailable === 'boolean' ? doc.isAvailable : true,
  };
}

/** Apply safe defaults to an order document from Firestore */
export function normalizeOrder(doc) {
  return {
    id: doc.id ?? '',
    orderId: doc.orderId ?? doc.id ?? 'N/A',
    customerName: doc.customerName ?? 'Unknown Customer',
    customerNameLower: doc.customerNameLower ?? (doc.customerName || '').toLowerCase(),
    items: Array.isArray(doc.items) ? doc.items.map(normalizeOrderItem) : [],
    totalAmount: typeof doc.totalAmount === 'number' ? doc.totalAmount : 0,
    paymentStatus: doc.paymentStatus ?? 'Unpaid',
    orderStatus: doc.orderStatus ?? 'Pending',
    // New fields from migration
    userId: doc.userId ?? '',
    spiceLevel: doc.spiceLevel ?? 'Normal',
    deliveryNotes: doc.deliveryNotes ?? '',
    discountCode: doc.discountCode ?? null,
    createdAt: doc.createdAt instanceof Date
      ? doc.createdAt
      : doc.createdAt?.toDate
        ? doc.createdAt.toDate()
        : doc.createdAt ?? new Date(),
  };
}

/** Apply safe defaults to an individual order item */
function normalizeOrderItem(item) {
  return {
    menuItemId: item?.menuItemId ?? '',
    name: item?.name ?? 'Unknown Item',
    qty: typeof item?.qty === 'number' ? item.qty : 1,
    price: typeof item?.price === 'number' ? item.price : 0,
  };
}
