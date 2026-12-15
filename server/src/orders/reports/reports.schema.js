import { z } from 'zod';
import { dateText, id } from '../../core/schemas.js';

export const GROUPS = ['day', 'week', 'month', 'customer', 'route', 'brand', 'category', 'product'];
const format = z.enum(['json', 'csv', 'pdf']).default('json');

const MAX_DAYS = 366;
const validRange = (v) => {
  const days = (Date.parse(v.to) - Date.parse(v.from)) / 86_400_000;
  return days >= 0 && days <= MAX_DAYS;
};
const rangeMessage = { path: ['to'], message: `"To" must be on or after "From", and the range at most ${MAX_DAYS} days` };

export const salesQuery = z
  .strictObject({
    groupBy: z.enum(GROUPS).default('day'),
    from: dateText,
    to: dateText,
    routeId: id.optional(),
    customerId: id.optional(),
    brandId: id.optional(),
    categoryId: id.optional(),
    format,
  })
  .refine(validRange, rangeMessage);

export const statusQuery = z.strictObject({ from: dateText, to: dateText, format }).refine(validRange, rangeMessage);
