import { z } from 'zod';
import { limit, page, reason } from '../../core/schemas.js';
import { ADJUSTMENT_STATUS } from '../constants.js';

export const listQuery = z.strictObject({
  page,
  limit,
  status: z.enum(Object.values(ADJUSTMENT_STATUS)).optional(),
});

export const rejectBody = z.strictObject({ reason });
