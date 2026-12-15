import { z } from 'zod';

/** Reusable validation pieces. */
export const id = z.coerce.number().int().positive();
export const idParams = z.strictObject({ id });

export const page = z.coerce.number().int().min(1).default(1);
export const limit = z.coerce.number().int().min(1).max(100).default(20);
export const sortOrder = z.enum(['asc', 'desc']).default('desc');
export const boolText = z.enum(['true', 'false']).transform((v) => v === 'true');
export const search = z.string().trim().min(1).max(100);

export const dateText = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), 'Not a real date');

export const reason = z.string().trim().min(3, 'Please give a reason (at least 3 characters)').max(500);
