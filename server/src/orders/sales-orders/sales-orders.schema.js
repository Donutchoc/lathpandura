import { z } from 'zod';
import { boolText, dateText, id, limit, page, reason, search, sortOrder } from '../../core/schemas.js';
import { ORDER_STATUS, WAREHOUSE_STATUS } from '../constants.js';

// The browser sends only product ids and quantities. Prices are never accepted.
const items = z
  .array(z.strictObject({ productId: id, quantity: z.number().int().min(1).max(100000) }))
  .min(1, 'Add at least one product')
  .max(200)
  .refine((list) => new Set(list.map((i) => i.productId)).size === list.length, {
    message: 'A product can appear only once in an order',
  });

const notes = z.string().trim().max(500).nullable().optional();
const version = z.number().int().min(1);

export const previewBody = z.strictObject({ customerId: id, items });
export const createBody = z.strictObject({ customerId: id, items, notes });
export const updateBody = z.strictObject({ customerId: id, items, notes, version });
export const confirmBody = z.strictObject({ version });
export const cancelBody = z.strictObject({ reason });

export const listQuery = z.strictObject({
  page,
  limit,
  status: z.enum(Object.values(ORDER_STATUS)).optional(),
  warehouseStatus: z.enum(Object.values(WAREHOUSE_STATUS)).optional(),
  customerId: id.optional(),
  routeId: id.optional(),
  from: dateText.optional(),
  to: dateText.optional(),
  search: search.optional(),
  invoiceable: boolText.optional(),
  sort: z.enum(['createdAt', 'orderNo', 'netTotal']).default('createdAt'),
  order: sortOrder,
});
