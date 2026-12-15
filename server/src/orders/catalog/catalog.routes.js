import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../core/db.js';
import { id, limit, page, search } from '../../core/schemas.js';
import { validate } from '../../middleware/validate.js';
import * as catalog from '../integrations/catalog.js';

const productsQuery = z.strictObject({
  page,
  limit,
  search: search.optional(),
  brandId: id.optional(),
  categoryId: id.optional(),
});

/**
 * Product search for ordering (FR-05). READ-ONLY: products, brands, categories
 * and prices are managed by other modules.
 */
export const catalogRouter = Router();

catalogRouter.get('/products', validate({ query: productsQuery }), async (req, res) => {
  res.json(await catalog.searchProducts(db, req.valid.query));
});

catalogRouter.get('/brands', async (_req, res) => {
  res.json({ data: await catalog.listBrands(db) });
});

catalogRouter.get('/categories', async (_req, res) => {
  res.json({ data: await catalog.listCategories(db) });
});
