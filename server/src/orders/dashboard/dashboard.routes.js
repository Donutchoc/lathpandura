import { Router } from 'express';
import { config, SQL_TODAY } from '../../core/config.js';
import { db } from '../../core/db.js';
import { INVOICEABLE_WAREHOUSE_STATUSES, OPEN_DELIVERY_STATUSES, ORDER_STATUS } from '../constants.js';

const TZ = config.timezone;
const dayStart = (expr) => `((${expr})::timestamp at time zone '${TZ}')`;

/** One round of small queries for the dashboard cards (FR-15). */
async function summary() {
  const counts = await db.query('select status, count(*) as count from sales_orders group by status');
  const orderCounts = Object.fromEntries(Object.values(ORDER_STATUS).map((s) => [s, 0]));
  for (const row of counts.rows) orderCounts[row.status] = row.count;

  const work = await db.query(
    `select
       (select count(*) from deliveries where status = any($1::text[])) as pending_deliveries,
       (select count(*) from invoice_adjustments where status = 'pending') as pending_adjustments,
       (select count(*) from sales_orders o
         where o.status = 'confirmed' and o.warehouse_status = any($2::text[])
           and not exists (select 1 from invoices i where i.order_id = o.id)) as awaiting_invoice`,
    [OPEN_DELIVERY_STATUSES, INVOICEABLE_WAREHOUSE_STATUSES],
  );

  const sales = await db.query(
    `select
       coalesce(sum(net_total) filter (where confirmed_at >= ${dayStart(SQL_TODAY)}), 0) as today_net,
       count(*) filter (where confirmed_at >= ${dayStart(SQL_TODAY)}) as today_orders,
       coalesce(sum(net_total), 0) as month_net,
       count(*) as month_orders
     from sales_orders
     where status in ('confirmed', 'completed')
       and confirmed_at >= ${dayStart(`date_trunc('month', ${SQL_TODAY})`)}`,
  );

  const trend = await db.query(
    `select to_char(d.day, 'YYYY-MM-DD') as day, coalesce(sum(o.net_total), 0) as net_total, count(o.id) as orders
     from (select generate_series(${SQL_TODAY} - 13, ${SQL_TODAY}, interval '1 day')::date as day) d
     left join sales_orders o
       on o.status in ('confirmed', 'completed')
      and o.confirmed_at >= ${dayStart('d.day')}
      and o.confirmed_at < ${dayStart('d.day + 1')}
     group by d.day order by d.day`,
  );

  const recent = await db.query(
    `select o.id, o.order_no, o.status, o.net_total, o.created_at, c.shop_name as customer_name
     from sales_orders o join customers c on c.id = o.customer_id
     order by o.created_at desc, o.id desc limit 6`,
  );

  return {
    orderCounts,
    ...work.rows[0],
    sales: sales.rows[0],
    salesTrend: trend.rows,
    recentOrders: recent.rows,
  };
}

/** /api/v1/dashboard */
export const dashboardRouter = Router();
dashboardRouter.get('/summary', async (_req, res) => {
  res.json(await summary());
});
