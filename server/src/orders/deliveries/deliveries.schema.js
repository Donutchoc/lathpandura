import { z } from 'zod';
import { dateText, id, limit, page, reason, search, sortOrder } from '../../core/schemas.js';
import { DELIVERY_STATUS } from '../constants.js';

export const createBody = z.strictObject({
  routeId: id,
  scheduledDate: dateText,
  vehicleId: id,
  driverId: id,
  orderIds: z
    .array(id)
    .min(1, 'Select at least one order')
    .max(100)
    .refine((list) => new Set(list).size === list.length, { message: 'An order can be selected only once' }),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const rescheduleBody = z.strictObject({ scheduledDate: dateText, vehicleId: id, driverId: id, reason });

export const listQuery = z.strictObject({
  page,
  limit,
  status: z.enum(Object.values(DELIVERY_STATUS)).optional(),
  routeId: id.optional(),
  from: dateText.optional(),
  to: dateText.optional(),
  search: search.optional(),
  order: sortOrder,
});

export const schedulableQuery = z.strictObject({ routeId: id.optional() });
export const resourcesQuery = z.strictObject({ date: dateText, excludeDeliveryId: id.optional() });
