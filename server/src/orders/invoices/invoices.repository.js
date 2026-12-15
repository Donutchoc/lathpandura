import { config } from '../../core/config.js';
import { snakeize } from '../../core/db.js';
import { addDateRange, likePattern, offsetOf, orderBy, paginate, whereBuilder } from '../../core/sql.js';

const HEADER_SELECT = `
  select inv.id, inv.invoice_no, inv.revision, inv.gross_total, inv.discount_total, inv.vat_total, inv.net_total,
         inv.verification_status, inv.payment_status, inv.created_at, inv.updated_at,
         inv.order_id, o.order_no, o.status as order_status,
         inv.customer_id, c.code as customer_code, c.shop_name as customer_name,
         c.contact_no as customer_contact_no, c.address as customer_address,
         r.name as route_name, a.name as area_name, u.full_name as created_by_name
  from invoices inv
  join sales_orders o on o.id = inv.order_id
  join customers c on c.id = inv.customer_id
  join sales_routes r on r.id = o.route_id
  join areas a on a.id = r.area_id
  left join users u on u.id = inv.created_by`;

const SORT_COLUMNS = { createdAt: 'x.created_at', invoiceNo: 'x.invoice_no', netTotal: 'x.net_total' };

export async function list(q, f) {
  const where = whereBuilder();
  if (f.search) {
    where.add("(inv.invoice_no ilike ? escape '\\' or o.order_no ilike ? escape '\\' or c.shop_name ilike ? escape '\\')", likePattern(f.search));
  }
  if (f.customerId) where.add('inv.customer_id = ?', f.customerId);
  if (f.verificationStatus) where.add('inv.verification_status = ?', f.verificationStatus);
  if (f.paymentStatus) where.add('inv.payment_status = ?', f.paymentStatus);
  addDateRange(where, 'inv.created_at', f, config.timezone);
  const { rows } = await q.query(
    `select x.*, count(*) over() as total_count from (${HEADER_SELECT} ${where.sql}) x
     order by ${orderBy(f.sort, f.order, SORT_COLUMNS, 'createdAt')}, x.id desc
     limit ${where.param(f.limit)} offset ${where.param(offsetOf(f))}`,
    where.params,
  );
  return paginate(rows, f);
}

export async function findHeader(q, invoiceId) {
  const { rows } = await q.query(`${HEADER_SELECT} where inv.id = $1`, [invoiceId]);
  return rows[0] ?? null;
}

export async function findByOrderId(q, orderId) {
  const { rows } = await q.query('select id, invoice_no from invoices where order_id = $1', [orderId]);
  return rows[0] ?? null;
}

export async function lock(q, invoiceId) {
  const { rows } = await q.query(
    'select id, invoice_no, order_id, customer_id, revision, net_total from invoices where id = $1 for update',
    [invoiceId],
  );
  return rows[0] ?? null;
}

export async function findItems(q, invoiceId) {
  const { rows } = await q.query(
    `select ii.id, ii.order_item_id, ii.line_no, ii.product_id, p.code as product_code, p.name as product_name, p.unit,
            ii.quantity, ii.is_free_issue, ii.unit_price, ii.promo_discount_pct, ii.customer_discount_pct, ii.vat_rate,
            ii.gross_amount, ii.discount_amount, ii.vat_amount, ii.line_net,
            oi.quantity as ordered_qty, oi.delivered_qty
     from invoice_items ii
     join products p on p.id = ii.product_id
     join sales_order_items oi on oi.id = ii.order_item_id
     where ii.invoice_id = $1 order by ii.line_no`,
    [invoiceId],
  );
  return rows;
}

export async function insert(q, { invoiceNo, orderId, customerId, totals, userId }) {
  const { rows } = await q.query(
    `insert into invoices (invoice_no, order_id, customer_id, gross_total, discount_total, vat_total, net_total, created_by)
     values ($1, $2, $3, $4, $5, $6, $7, $8) returning id`,
    [invoiceNo, orderId, customerId, totals.grossTotal, totals.discountTotal, totals.vatTotal, totals.netTotal, userId],
  );
  return rows[0].id;
}

export async function insertItems(q, invoiceId, lines) {
  await q.query(
    `insert into invoice_items (invoice_id, order_item_id, line_no, product_id, quantity, is_free_issue, unit_price,
            promo_discount_pct, customer_discount_pct, vat_rate, gross_amount, discount_amount, vat_amount, line_net)
     select $1, x.order_item_id, x.line_no, x.product_id, x.quantity, x.is_free_issue, x.unit_price,
            x.promo_discount_pct, x.customer_discount_pct, x.vat_rate, x.gross_amount, x.discount_amount, x.vat_amount, x.line_net
     from jsonb_to_recordset($2::jsonb) as x(
       order_item_id bigint, line_no integer, product_id bigint, quantity integer, is_free_issue boolean,
       unit_price numeric, promo_discount_pct numeric, customer_discount_pct numeric, vat_rate numeric,
       gross_amount numeric, discount_amount numeric, vat_amount numeric, line_net numeric)`,
    [invoiceId, JSON.stringify(snakeize(lines))],
  );
}

export async function updateItemAmounts(q, itemId, { quantity, grossAmount, discountAmount, vatAmount, lineNet }) {
  await q.query(
    `update invoice_items set quantity = $2, gross_amount = $3, discount_amount = $4, vat_amount = $5, line_net = $6
     where id = $1`,
    [itemId, quantity, grossAmount, discountAmount, vatAmount, lineNet],
  );
}

export async function updateTotals(q, invoiceId, totals) {
  await q.query(
    `update invoices set gross_total = $2, discount_total = $3, vat_total = $4, net_total = $5, revision = revision + 1
     where id = $1`,
    [invoiceId, totals.grossTotal, totals.discountTotal, totals.vatTotal, totals.netTotal],
  );
}

export async function findAdjustments(q, invoiceId) {
  const { rows } = await q.query(
    `select adj.id, adj.adjustment_no, adj.status, adj.reason, adj.created_at, adj.decided_at,
            adj.old_net_total, adj.new_net_total, adj.rejection_reason,
            rq.full_name as requested_by_name, dc.full_name as decided_by_name
     from invoice_adjustments adj
     join users rq on rq.id = adj.requested_by
     left join users dc on dc.id = adj.decided_by
     where adj.invoice_id = $1 order by adj.created_at desc, adj.id desc`,
    [invoiceId],
  );
  return rows;
}
