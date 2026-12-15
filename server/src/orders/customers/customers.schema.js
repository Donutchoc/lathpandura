import { z } from 'zod';
import { boolText, id, limit, page, search, sortOrder } from '../../core/schemas.js';

const customerFields = {
  shopName: z.string().trim().min(2, 'Shop name is required').max(150),
  contactNo: z.string().trim().regex(/^[0-9+\-\s]{7,20}$/, 'Enter a valid contact number'),
  address: z.string().trim().min(5, 'Address is required').max(300),
  channelCode: z.string().trim().min(1).max(40),
  typeCode: z.string().trim().min(1).max(40),
  areaId: id,
  routeId: id,
};

export const createBody = z.strictObject(customerFields);
export const updateBody = z.strictObject(customerFields);
export const statusBody = z.strictObject({ isActive: z.boolean() });

export const listQuery = z.strictObject({
  page,
  limit,
  search: search.optional(),
  channelCode: z.string().trim().max(40).optional(),
  typeCode: z.string().trim().max(40).optional(),
  areaId: id.optional(),
  routeId: id.optional(),
  isActive: boolText.optional(),
  sort: z.enum(['shopName', 'code', 'createdAt']).default('shopName'),
  order: sortOrder.default('asc'),
});
