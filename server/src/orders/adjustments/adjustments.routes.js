import { Router } from 'express';
import { idParams } from '../../core/schemas.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './adjustments.controller.js';
import { listQuery, rejectBody } from './adjustments.schema.js';

/**
 * /api/v1/invoice-adjustments (FR-13)
 * Requests are created by Sales Representatives in the mobile app. The Order
 * Manager can only view them and approve or reject.
 */
export const adjustmentsRouter = Router();
adjustmentsRouter.get('/', validate({ query: listQuery }), controller.list);
adjustmentsRouter.get('/:id', validate({ params: idParams }), controller.get);
adjustmentsRouter.post('/:id/approve', validate({ params: idParams }), controller.approve);
adjustmentsRouter.post('/:id/reject', validate({ params: idParams, body: rejectBody }), controller.reject);
