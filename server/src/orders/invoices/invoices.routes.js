import { Router } from 'express';
import { idParams } from '../../core/schemas.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './invoices.controller.js';
import { listQuery, orderParams } from './invoices.schema.js';

/**
 * /api/v1/invoices (FR-10)
 * verification_status and payment_status are written by Finance. There is no
 * route here that changes them.
 */
export const invoicesRouter = Router();
invoicesRouter.get('/', validate({ query: listQuery }), controller.list);
invoicesRouter.post('/from-order/:orderId', validate({ params: orderParams }), controller.generate);
invoicesRouter.get('/:id', validate({ params: idParams }), controller.get);
invoicesRouter.get('/:id/pdf', validate({ params: idParams }), controller.pdf);
