import { offsetOf, paginate, whereBuilder } from '../../core/sql.js';

const HEADER_SELECT = `
  select adj.id, adj.adjustment_no, adj.status, adj.reason, adj.created_at, adj.decided_at,
         adj.rejection_reason, adj.old_net_total, adj.new_net_total,
         adj.invoice_id, inv.invoice_no, inv.net_total as invoice_net_total, inv.revision as invoice_revision,
         inv.order_id, o.order_no, c.shop_name as customer_name, r.name as route_name,
         adj.requested_by, rq.full_name as requested_by_name, dc.full_name as decided_by_name
  from invoice_adjustments adj
  join invoices inv on inv.id = adj.invoice_id
  join sales_orders o on o.id = inv.order_id
  join customers c on c.id = inv.customer_id
  join sales_routes r on r.id = o.route_id
  join users rq on rq.id = adj.requested_by
  left join users dc on dc.id = adj.decided_by`;

export async function list(q, f) {
  const where = whereBuilder();
  if (f.status) where.add('adj.status = ?', f.status);
  const { rows } = await q.query(
    `select x.*, count(*) over() as total_count from (${HEADER_SELECT} ${where.sql}) x
     order by (x.status = 'pending') desc, x.created_at desc, x.id desc
     limit ${where.param(f.limit)} offset ${where.param(offsetOf(f))}`,
    where.params,
  );
  return paginate(rows, f);
}

export async function findHeader(q, adjustmentId) {
  const { rows } = await q.query(`${HEADER_SELECT} where adj.id = $1`, [adjustmentId]);
  return rows[0] ?? null;
}

export async function lock(q, adjustmentId) {
  const { rows } = await q.query(
    'select id, adjustment_no, invoice_id, requested_by, status from invoice_adjustments where id = $1 for update',
    [adjustmentId],
  );
  return rows[0] ?? null;
}

export async function findItems(q, adjustmentId) {
  const { rows } = await q.query(
    `select ai.id, ai.invoice_item_id, ai.product_id, p.code as product_code, p.name as product_name, p.unit,
            ai.original_qty, ai.requested_qty, ai.reason,
            ii.is_free_issue, ii.unit_price, ii.promo_discount_pct, ii.customer_discount_pct, ii.vat_rate
     from invoice_adjustment_items ai
     join invoice_items ii on ii.id = ai.invoice_item_id
     join products p on p.id = ai.product_id
     where ai.adjustment_id = $1 order by ii.line_no`,
    [adjustmentId],
  );
  return rows;
}

export async function insert(q, { adjustmentNo, invoiceId, requestedBy, reason }) {
  const { rows } = await q.query(
    `insert into invoice_adjustments (adjustment_no, invoice_id, requested_by, reason)
     values ($1, $2, $3, $4) returning id`,
    [adjustmentNo, invoiceId, requestedBy, reason],
  );
  return rows[0].id;
}

export async function hasPending(q, invoiceId) {
  const { rowCount } = await q.query("select 1 from invoice_adjustments where invoice_id = $1 and status = 'pending'", [invoiceId]);
  return rowCount > 0;
}

export async function insertItem(q, adjustmentId, item) {
  await q.query(
    `insert into invoice_adjustment_items (adjustment_id, invoice_item_id, product_id, original_qty, requested_qty, reason)
     values ($1, $2, $3, $4, $5, $6)`,
    [adjustmentId, item.invoiceItemId, item.productId, item.originalQty, item.requestedQty, item.reason ?? null],
  );
}

export async function markApproved(q, adjustmentId, { userId, oldNetTotal, newNetTotal }) {
  await q.query(
    `update invoice_adjustments set status = 'approved', decided_by = $2, decided_at = now(),
            old_net_total = $3, new_net_total = $4
     where id = $1`,
    [adjustmentId, userId, oldNetTotal, newNetTotal],
  );
}

export async function markRejected(q, adjustmentId, { userId, reason }) {
  await q.query(
    `update invoice_adjustments set status = 'rejected', decided_by = $2, decided_at = now(), rejection_reason = $3
     where id = $1`,
    [adjustmentId, userId, reason],
  );
}
