import { Router } from 'express';
import { adjustmentsRouter } from './adjustments/adjustments.routes.js';
import { auditRouter } from './audit-view/audit.routes.js';
import { catalogRouter } from './catalog/catalog.routes.js';
import { customersRouter } from './customers/customers.routes.js';
import { dashboardRouter } from './dashboard/dashboard.routes.js';
import { deliveriesRouter } from './deliveries/deliveries.routes.js';
import { invoicesRouter } from './invoices/invoices.routes.js';
import { masterdataRouter } from './masterdata/masterdata.routes.js';
import { reportsRouter } from './reports/reports.routes.js';
import { salesOrdersRouter } from './sales-orders/sales-orders.routes.js';

/**
 * Everything the Order Manager can do. Mounted under /api/v1 behind
 * authenticate + authorize('order_manager') in app.js.
 *
 * What is NOT here is as important as what is: there are no routes to manage
 * areas, routes, products, prices, VAT, discounts, stock, vehicles or drivers,
 * and none to change warehouse, delivery or payment statuses.
 */
export const ordersRouter = Router();
ordersRouter.use('/customers', customersRouter);
ordersRouter.use('/catalog', catalogRouter);
ordersRouter.use('/orders', salesOrdersRouter);
ordersRouter.use('/invoices', invoicesRouter);
ordersRouter.use('/deliveries', deliveriesRouter);
ordersRouter.use('/invoice-adjustments', adjustmentsRouter);
ordersRouter.use('/dashboard', dashboardRouter);
ordersRouter.use('/reports', reportsRouter);
ordersRouter.use('/audit-logs', auditRouter);
ordersRouter.use('/', masterdataRouter); // /areas, /routes
