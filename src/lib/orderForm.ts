import { z } from 'zod';
import { LIMITS, ORDER_STATUS_LIST, PAYMENT_STATUS, SPICE_LEVELS, orderItemInputSchema } from '../shared';

const MAX_ADJUSTMENT = 5_000_000;

/** What the admin "new order" form submits. Prices come from the menu, never from here. */
export const trackerOrderSchema = z.object({
  customerName: z.string().trim().min(1, 'Nama wajib diisi').max(LIMITS.MAX_NAME),
  customerPhone: z.string().max(20).default(''),
  items: z.array(orderItemInputSchema).min(1, 'Tambah minimal 1 menu').max(LIMITS.MAX_ITEMS),
  adjustment: z.number().int().min(-MAX_ADJUSTMENT).max(MAX_ADJUSTMENT).default(0),
  adjustmentNote: z.string().max(80).default(''),
  paymentStatus: z.enum([PAYMENT_STATUS.UNPAID, PAYMENT_STATUS.PAID]).default(PAYMENT_STATUS.UNPAID),
  orderStatus: z.enum(ORDER_STATUS_LIST as [string, ...string[]]).default('Pending'),
  spiceLevel: z.enum(SPICE_LEVELS).default('Normal'),
  deliveryNotes: z.string().max(LIMITS.MAX_NOTES).default(''),
});

export type TrackerOrderInput = z.input<typeof trackerOrderSchema>;

/** Editing never touches status or payment: those have their own audited actions. */
export const orderEditSchema = trackerOrderSchema.omit({ paymentStatus: true, orderStatus: true });

export type OrderEditInput = z.input<typeof orderEditSchema>;
