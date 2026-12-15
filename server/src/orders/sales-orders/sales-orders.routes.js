import { Router } from 'express';
import { idParams } from '../../core/schemas.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './sales-orders.controller.js';
import { cancelBody, confirmBody, createBody, listQuery, previewBody, updateBody } from './sales-orders.schema.js';

/**
 * /api/v1/orders (FR-04, FR-06, FR-07, FR-08, FR-09)
 * There is no route that changes warehouse_status: Warehouse owns it.
 */
export const salesOrdersRouter = Router();
salesOrdersRouter.get('/', validate({ query: listQuery }), controller.list);
salesOrdersRouter.post('/', validate({ body: createBody }), controller.create);
salesOrdersRouter.post('/preview', validate({ body: previewBody }), controller.preview);
salesOrdersRouter.get('/:id', validate({ params: idParams }), controller.get);
salesOrdersRouter.put('/:id', validate({ params: idParams, body: updateBody }), controller.update);
salesOrdersRouter.get('/:id/history', validate({ params: idParams }), controller.history);
salesOrdersRouter.post('/:id/confirm', validate({ params: idParams, body: confirmBody }), controller.confirm);
salesOrdersRouter.post('/:id/cancel', validate({ params: idParams, body: cancelBody }), controller.cancel);
