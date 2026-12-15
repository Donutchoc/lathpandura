import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../core/db.js';
import { notFound } from '../../core/errors.js';
import { id, idParams } from '../../core/schemas.js';
import { validate } from '../../middleware/validate.js';
import * as masterdata from '../integrations/masterdata.js';

/**
 * Areas and sales routes are READ-ONLY for the Order Manager (FR-03).
 * There are deliberately no POST, PATCH or DELETE routes here.
 */
export const masterdataRouter = Router();

masterdataRouter.get('/areas', async (_req, res) => {
  res.json({ data: await masterdata.listAreas(db) });
});

masterdataRouter.get('/areas/:id/routes', validate({ params: idParams }), async (req, res) => {
  if (!(await masterdata.getArea(db, req.valid.params.id))) throw notFound('Area');
  res.json({ data: await masterdata.listRoutes(db, { areaId: req.valid.params.id }) });
});

masterdataRouter.get('/routes', validate({ query: z.strictObject({ areaId: id.optional() }) }), async (req, res) => {
  res.json({ data: await masterdata.listRoutes(db, req.valid.query) });
});

masterdataRouter.get('/routes/assignments', async (_req, res) => {
  res.json({ data: await masterdata.listAssignments(db) });
});
