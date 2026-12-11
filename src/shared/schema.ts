import { z } from 'zod';
import { LIMITS, SPICE_LEVELS } from './constants';

export const orderItemInputSchema = z.object({
  menuItemId: z.string().min(1).max(64),
  qty: z.number().int().min(1).max(LIMITS.MAX_QTY),
});

/** Payload accepted from the Flutter app by the createOrder callable. */
export const orderInputSchema = z.object({
  customerName: z.string().trim().min(1).max(LIMITS.MAX_NAME),
  customerPhone: z.string().max(20).optional().default(''),
  items: z.array(orderItemInputSchema).min(1).max(LIMITS.MAX_ITEMS),
  spiceLevel: z.enum(SPICE_LEVELS).optional().default('Normal'),
  deliveryNotes: z.string().max(LIMITS.MAX_NOTES).optional().default(''),
});

export type OrderInput = z.infer<typeof orderInputSchema>;
