import { Router } from 'express';
import { idParams } from '../../core/schemas.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './deliveries.controller.js';
import { createBody, listQuery, rescheduleBody, resourcesQuery, schedulableQuery } from './deliveries.schema.js';

/**
 * /api/v1/deliveries (FR-11, FR-12)
 * Delivery status and delivered quantities come from the mobile app. There is
 * no route here that changes them or confirms a delivery.
 */
export const deliveriesRouter = Router();
deliveriesRouter.get('/', validate({ query: listQuery }), controller.list);
deliveriesRouter.post('/', validate({ body: createBody }), controller.create);
deliveriesRouter.get('/schedulable-orders', validate({ query: schedulableQuery }), controller.schedulableOrders);
deliveriesRouter.get('/resources', validate({ query: resourcesQuery }), controller.resources);
deliveriesRouter.get('/:id', validate({ params: idParams }), controller.get);
deliveriesRouter.patch('/:id/reschedule', validate({ params: idParams, body: rescheduleBody }), controller.reschedule);
