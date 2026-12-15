import { Router } from 'express';
import { idParams } from '../../core/schemas.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './customers.controller.js';
import { createBody, listQuery, statusBody, updateBody } from './customers.schema.js';

/** /api/v1/customers (FR-02, FR-03) */
export const customersRouter = Router();
customersRouter.get('/', validate({ query: listQuery }), controller.list);
customersRouter.get('/lookups', controller.lookups);
customersRouter.post('/', validate({ body: createBody }), controller.create);
customersRouter.get('/:id', validate({ params: idParams }), controller.get);
customersRouter.patch('/:id', validate({ params: idParams, body: updateBody }), controller.update);
customersRouter.patch('/:id/status', validate({ params: idParams, body: statusBody }), controller.setStatus);
