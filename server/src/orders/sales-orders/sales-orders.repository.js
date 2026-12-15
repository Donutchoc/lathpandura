import { config } from '../../core/config.js';
import { snakeize } from '../../core/db.js';
import { addDateRange, likePattern, offsetOf, orderBy, paginate, whereBuilder } from '../../core/sql.js';
import { INVOICEABLE_WAREHOUSE_STATUSES, ORDER_STATUS } from '../constants.js';

const HEADER_SELECT = `
  select o.id, o.order_no, o.status, o.warehouse_status, o.warehouse_updated_at, o.source,
         o.gross_total, o.discount_total, o.vat_total, o.net_total, o.notes, o.cancel_reason,
         o.confirmed_at, o.cancelled_at, o.completed_at, o.created_at, o.updated_at, o.version,
         o.customer_id, c.code as customer_code, c.shop_name as customer_name,
         c.contact_no as customer_contact_no, c.address as customer_address, c.is_active as customer_is_active,
         o.route_id, r.name as route_name, a.name as area_name,
         cb.full_name as created_by_name, fb.full_name as confirmed_by_name, xb.full_name as cancelled_by_name,
         inv.id as invoice_id, inv.invoice_no,
         (select count(*) from sales_order_items i where i.order_id = o.id and not i.is_free_issue) as item_count
  from sales_orders o
  join customers c on c.id = o.customer_id
  join sales_routes r on r.id = o.route_id
  join areas a on a.id = r.area_id
  left join users cb on cb.id = o.created_by
  left join users fb on fb.id = o.confirmed_by
  left join users xb on xb.id = o.cancelled_by
  left join invoices inv on inv.order_id = o.id`;

const SORT_COLUMNS = { createdAt: 'x.created_at', orderNo: 'x.order_no', netTotal: 'x.net_total' };

export async function list(q, f) {
  const where = whereBuilder();
  if (f.status) where.add('o.status = ?', f.status);
  if (f.warehouseStatus) where.add('o.warehouse_status = ?', f.warehouseStatus);
  if (f.customerId) where.add('o.customer_id = ?', f.customerId);
  if (f.routeId) where.add('o.route_id = ?', f.routeId);
  addDateRange(where, 'o.created_at', f, config.timezone);
  if (f.search) where.add("(o.order_no ilike ? escape '\\' or c.shop_name ilike ? escape '\\')", likePattern(f.search));
  if (f.invoiceable) {
    where.add('o.status = ?', ORDER_STATUS.CONFIRMED);
    where.add('o.warehouse_status = any(?::text[])', INVOICEABLE_WAREHOUSE_STATUSES);
    where.raw('inv.id is null');
  }
  const { rows } = await q.query(
    `select x.*, count(*) over() as total_count from (${HEADER_SELECT} ${where.sql}) x
     order by ${orderBy(f.sort, f.order, SORT_COLUMNS, 'createdAt')}, x.id desc
     limit ${where.param(f.limit)} offset ${where.param(offsetOf(f))}`,
    where.params,
  );
  return paginate(rows, f);
}

export async function findHeader(q, orderId) {
  const { rows } = await q.query(`${HEADER_SELECT} where o.id = $1`, [orderId]);
  return rows[0] ?? null;
}

/** Locks the order row until the transaction ends. */
export async function lock(q, orderId) {
  const { rows } = await q.query(
    `select id, order_no, status, warehouse_status, version, customer_id, route_id
     from sales_orders where id = $1 for update`,
    [orderId],
  );
  return rows[0] ?? null;
}

export async function findItems(q, orderId) {
  const { rows } = await q.query(
    `select i.id, i.line_no, i.product_id, p.code as product_code, p.name as product_name, p.unit,
            i.quantity, i.is_free_issue, i.unit_price, i.promo_discount_pct, i.customer_discount_pct, i.vat_rate,
            i.gross_amount, i.discount_amount, i.vat_amount, i.line_net, i.issued_qty, i.delivered_qty
     from sales_order_items i join products p on p.id = i.product_id
     where i.order_id = $1 order by i.line_no`,
    [orderId],
  );
  return rows;
}

export async function insertOrder(q, { orderNo, customerId, routeId, notes, totals, userId }) {
  const { rows } = await q.query(
    `insert into sales_orders (order_no, customer_id, route_id, notes, gross_total, discount_total, vat_total, net_total, created_by, updated_by)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9) returning id`,
    [orderNo, customerId, routeId, notes ?? null, totals.grossTotal, totals.discountTotal, totals.vatTotal, totals.netTotal, userId],
  );
  return rows[0].id;
}

export async function updateDraft(q, orderId, { customerId, routeId, notes, totals, userId }) {
  await q.query(
    `update sales_orders set customer_id = $2, route_id = $3, notes = $4, gross_total = $5, discount_total = $6,
            vat_total = $7, net_total = $8, updated_by = $9, version = version + 1
     where id = $1`,
    [orderId, customerId, routeId, notes ?? null, totals.grossTotal, totals.discountTotal, totals.vatTotal, totals.netTotal, userId],
  );
}

export async function markConfirmed(q, orderId, { totals, userId }) {
  await q.query(
    `update sales_orders set status = 'confirmed', warehouse_status = 'pending', gross_total = $2, discount_total = $3,
            vat_total = $4, net_total = $5, confirmed_by = $6, confirmed_at = now(), updated_by = $6, version = version + 1
     where id = $1`,
    [orderId, totals.grossTotal, totals.discountTotal, totals.vatTotal, totals.netTotal, userId],
  );
}

export async function markCancelled(q, orderId, { reason, userId }) {
  await q.query(
    `update sales_orders set status = 'cancelled', cancel_reason = $2, cancelled_by = $3, cancelled_at = now(),
            updated_by = $3, version = version + 1
     where id = $1`,
    [orderId, reason, userId],
  );
}

/** Replaces all lines of an order with freshly priced lines. */
export async function replaceItems(q, orderId, lines) {
  await q.query('delete from sales_order_items where order_id = $1', [orderId]);
  await q.query(
    `insert into sales_order_items (order_id, line_no, product_id, quantity, is_free_issue, unit_price,
            promo_discount_pct, customer_discount_pct, vat_rate, gross_amount, discount_amount, vat_amount, line_net)
     select $1, x.line_no, x.product_id, x.quantity, x.is_free_issue, x.unit_price,
            x.promo_discount_pct, x.customer_discount_pct, x.vat_rate, x.gross_amount, x.discount_amount, x.vat_amount, x.line_net
     from jsonb_to_recordset($2::jsonb) as x(
       line_no integer, product_id bigint, quantity integer, is_free_issue boolean, unit_price numeric,
       promo_discount_pct numeric, customer_discount_pct numeric, vat_rate numeric,
       gross_amount numeric, discount_amount numeric, vat_amount numeric, line_net numeric)`,
    [orderId, JSON.stringify(snakeize(lines))],
  );
}

export async function insertHistory(q, { orderId, fromStatus, toStatus, reason = null, userId = null }) {
  await q.query(
    'insert into order_status_history (order_id, from_status, to_status, reason, changed_by) values ($1, $2, $3, $4, $5)',
    [orderId, fromStatus, toStatus, reason, userId],
  );
}

export async function findHistory(q, orderId) {
  const { rows } = await q.query(
    `select h.id, h.from_status, h.to_status, h.reason, h.changed_at, coalesce(u.full_name, 'System') as changed_by_name
     from order_status_history h left join users u on u.id = h.changed_by
     where h.order_id = $1 order by h.changed_at, h.id`,
    [orderId],
  );
  return rows;
}

/** The newest delivery this order is on, or null. */
export async function findDelivery(q, orderId) {
  const { rows } = await q.query(
    `select d.id, d.delivery_no, d.status, d.scheduled_date, l.delivery_status
     from delivery_orders l join deliveries d on d.id = l.delivery_id
     where l.order_id = $1 order by d.created_at desc, d.id desc limit 1`,
    [orderId],
  );
  return rows[0] ?? null;
}

/**
 * Marks a confirmed order as completed when every line is fully delivered.
 * "Due" quantity is the invoiced quantity when an invoice exists, otherwise
 * the issued quantity, otherwise the ordered quantity.
 */
export async function completeIfFullyDelivered(q, orderId) {
  const { rowCount } = await q.query(
    `update sales_orders o set status = 'completed', completed_at = now(), version = version + 1
     where o.id = $1 and o.status = 'confirmed'
       and exists (select 1 from delivery_orders l where l.order_id = o.id
                   and l.delivery_status in ('delivered', 'partially_delivered'))
       and not exists (
         select 1 from sales_order_items i
         left join invoice_items ii on ii.order_item_id = i.id
         where i.order_id = o.id and i.delivered_qty < coalesce(ii.quantity, i.issued_qty, i.quantity))`,
    [orderId],
  );
  return rowCount > 0;
}
