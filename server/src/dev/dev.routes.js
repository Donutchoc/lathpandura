/**
 * DEVELOPMENT ONLY. Lets the Orders screens be tested before the Warehouse,
 * Fleet, Finance and mobile modules exist: these routes play those modules.
 *
 * Mounted only when the server is started with DEV_SIMULATOR=true (or with
 * the in-memory database), and never when NODE_ENV=production. The routes
 * still need a signed-in Order Manager.
 */
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../core/db.js';
import { validate } from '../middleware/validate.js';
import { DELIVERY_STATUS, PAYMENT_STATUSES, VERIFICATION_STATUSES, WAREHOUSE_FLOW } from '../orders/constants.js';
import { requestAdjustment, setDeliveryStatus, setFinanceStatus, setWarehouseStatus } from './simulators.js';

const docNo = z.string().trim().min(3).max(30);

const bodies = {
  warehouse: z.strictObject({ orderNo: docNo, status: z.enum(WAREHOUSE_FLOW.slice(1)), short: z.boolean().default(false) }),
  delivery: z.strictObject({ deliveryNo: docNo, status: z.enum(Object.values(DELIVERY_STATUS).filter((s) => s !== 'scheduled')) }),
  adjustment: z.strictObject({ invoiceNo: docNo, increase: z.boolean().default(false) }),
  finance: z.strictObject({ invoiceNo: docNo, status: z.enum([...VERIFICATION_STATUSES, ...PAYMENT_STATUSES].filter((s) => s !== 'pending')) }),
};

const actions = { warehouse: setWarehouseStatus, delivery: setDeliveryStatus, adjustment: requestAdjustment, finance: setFinanceStatus };

export const devRouter = Router();

/** What the simulator can act on right now, for the dropdowns in the panel. */
devRouter.get('/state', async (_req, res) => {
  const orders = await db.query(
    `select order_no, status, warehouse_status from sales_orders
     where status in ('confirmed', 'completed') order by id desc limit 15`,
  );
  const deliveries = await db.query('select delivery_no, status from deliveries order by id desc limit 15');
  const invoices = await db.query('select invoice_no, verification_status, payment_status from invoices order by id desc limit 15');
  res.json({ orders: orders.rows, deliveries: deliveries.rows, invoices: invoices.rows });
});

for (const [name, schema] of Object.entries(bodies)) {
  devRouter.post(`/${name}`, validate({ body: schema }), async (req, res) => {
    res.json({ message: await actions[name](req.valid.body) });
  });
}
