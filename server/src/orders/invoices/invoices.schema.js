import { z } from 'zod';
import { dateText, id, limit, page, search, sortOrder } from '../../core/schemas.js';
import { PAYMENT_STATUSES, VERIFICATION_STATUSES } from '../constants.js';

export const listQuery = z.strictObject({
  page,
  limit,
  search: search.optional(),
  customerId: id.optional(),
  verificationStatus: z.enum(VERIFICATION_STATUSES).optional(),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  from: dateText.optional(),
  to: dateText.optional(),
  sort: z.enum(['createdAt', 'invoiceNo', 'netTotal']).default('createdAt'),
  order: sortOrder,
});

export const orderParams = z.strictObject({ orderId: id });
