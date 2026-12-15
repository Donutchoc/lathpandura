import { likePattern, offsetOf, paginate, whereBuilder } from '../../core/sql.js';
import { OPEN_DELIVERY_STATUSES } from '../constants.js';

const HEADER_SELECT = `
  select d.id, d.delivery_no, d.status, d.scheduled_date, d.notes, d.created_at, d.updated_at,
         d.route_id, r.name as route_name, a.name as area_name,
         d.vehicle_id, v.reg_no as vehicle_reg_no, v.vehicle_type,
         d.driver_id, dr.full_name as driver_name, dr.phone as driver_phone,
         d.sales_rep_id, u.full_name as sales_rep_name,
         (select count(*) from delivery_orders l where l.delivery_id = d.id) as order_count
  from deliveries d
  join sales_routes r on r.id = d.route_id
  join areas a on a.id = r.area_id
  join vehicles v on v.id = d.vehicle_id
  join drivers dr on dr.id = d.driver_id
  left join users u on u.id = d.sales_rep_id`;

export async function list(q, f) {
  const where = whereBuilder();
  if (f.status) where.add('d.status = ?', f.status);
  if (f.routeId) where.add('d.route_id = ?', f.routeId);
  if (f.from) where.add('d.scheduled_date >= ?::date', f.from);
  if (f.to) where.add('d.scheduled_date <= ?::date', f.to);
  if (f.search) where.add("d.delivery_no ilike ? escape '\\'", likePattern(f.search));
  const { rows } = await q.query(
    `select x.*, count(*) over() as total_count from (${HEADER_SELECT} ${where.sql}) x
     order by x.scheduled_date ${f.order === 'asc' ? 'asc' : 'desc'}, x.id desc
     limit ${where.param(f.limit)} offset ${where.param(offsetOf(f))}`,
    where.params,
  );
  return paginate(rows, f);
}

export async function findHeader(q, deliveryId) {
  const { rows } = await q.query(`${HEADER_SELECT} where d.id = $1`, [deliveryId]);
  return rows[0] ?? null;
}

export async function lock(q, deliveryId) {
  const { rows } = await q.query(
    `select id, delivery_no, status, scheduled_date, vehicle_id, driver_id, sales_rep_id, route_id
     from deliveries where id = $1 for update`,
    [deliveryId],
  );
  return rows[0] ?? null;
}

/** Confirmed orders that are not on an open delivery and not yet delivered (FR-11). */
export async function findSchedulableOrders(q, { routeId = null, orderIds = null }) {
  const { rows } = await q.query(
    `select o.id, o.order_no, o.net_total, o.warehouse_status, o.confirmed_at,
            o.customer_id, c.shop_name as customer_name, c.address as customer_address,
            o.route_id, r.name as route_name, a.name as area_name, inv.invoice_no
     from sales_orders o
     join customers c on c.id = o.customer_id
     join sales_routes r on r.id = o.route_id
     join areas a on a.id = r.area_id
     left join invoices inv on inv.order_id = o.id
     where o.status = 'confirmed'
       and ($1::bigint is null or o.route_id = $1)
       and ($2::bigint[] is null or o.id = any($2))
       and not exists (
         select 1 from delivery_orders l join deliveries d on d.id = l.delivery_id
         where l.order_id = o.id
           and (d.status = any($3::text[]) or l.delivery_status in ('delivered', 'partially_delivered')))
     order by a.name, r.name, o.confirmed_at`,
    [routeId, orderIds, OPEN_DELIVERY_STATUSES],
  );
  return rows;
}

export async function insert(q, d) {
  const { rows } = await q.query(
    `insert into deliveries (delivery_no, route_id, vehicle_id, driver_id, sales_rep_id, scheduled_date, notes, created_by, updated_by)
     values ($1, $2, $3, $4, $5, $6::date, $7, $8, $8) returning id`,
    [d.deliveryNo, d.routeId, d.vehicleId, d.driverId, d.salesRepId, d.scheduledDate, d.notes ?? null, d.userId],
  );
  return rows[0].id;
}

export async function insertOrders(q, deliveryId, orderIds) {
  await q.query(
    'insert into delivery_orders (delivery_id, order_id) select $1, unnest($2::bigint[])',
    [deliveryId, orderIds],
  );
}

export async function reschedule(q, deliveryId, { scheduledDate, vehicleId, driverId, userId }) {
  await q.query(
    'update deliveries set scheduled_date = $2::date, vehicle_id = $3, driver_id = $4, updated_by = $5 where id = $1',
    [deliveryId, scheduledDate, vehicleId, driverId, userId],
  );
}

export async function findOrders(q, deliveryId) {
  const { rows } = await q.query(
    `select l.id as link_id, l.delivery_status, o.id as order_id, o.order_no, o.status as order_status,
            o.warehouse_status, o.net_total, c.shop_name as customer_name, c.address as customer_address,
            c.contact_no as customer_contact_no, inv.id as invoice_id, inv.invoice_no
     from delivery_orders l
     join sales_orders o on o.id = l.order_id
     join customers c on c.id = o.customer_id
     left join invoices inv on inv.order_id = o.id
     where l.delivery_id = $1 order by o.order_no`,
    [deliveryId],
  );
  return rows;
}

/** Due, delivered and remaining quantities per order line (FR-12). */
export async function findOrderItems(q, orderIds) {
  if (!orderIds.length) return [];
  const { rows } = await q.query(
    `select i.order_id, i.id, p.code as product_code, p.name as product_name, p.unit, i.is_free_issue,
            coalesce(ii.quantity, i.issued_qty, i.quantity) as due_qty, i.delivered_qty,
            greatest(coalesce(ii.quantity, i.issued_qty, i.quantity) - i.delivered_qty, 0) as remaining_qty
     from sales_order_items i
     join products p on p.id = i.product_id
     left join invoice_items ii on ii.order_item_id = i.id
     where i.order_id = any($1::bigint[]) order by i.order_id, i.line_no`,
    [orderIds],
  );
  return rows;
}
