import { config } from '../../core/config.js';
import { addDateRange, whereBuilder } from '../../core/sql.js';

const TZ = config.timezone;
const LOCAL = `(o.confirmed_at at time zone '${TZ}')`;

// key = what rows are grouped by, label = what the user sees. Fixed list, no user text.
const GROUPING = {
  day: { key: `to_char(${LOCAL}, 'YYYY-MM-DD')`, label: `to_char(${LOCAL}, 'YYYY-MM-DD')`, byTime: true },
  week: { key: `to_char(date_trunc('week', ${LOCAL}), 'YYYY-MM-DD')`, label: `'Week of ' || to_char(date_trunc('week', ${LOCAL}), 'YYYY-MM-DD')`, byTime: true },
  month: { key: `to_char(${LOCAL}, 'YYYY-MM')`, label: `to_char(${LOCAL}, 'Mon YYYY')`, byTime: true },
  customer: { key: 'c.id::text', label: "c.code || ' - ' || c.shop_name" },
  route: { key: 'r.id::text', label: 'r.name' },
  brand: { key: 'b.id::text', label: 'b.name' },
  category: { key: 'cat.id::text', label: 'cat.name' },
  product: { key: 'p.id::text', label: "p.code || ' - ' || p.name" },
};

/** Sales by confirmed date, from order lines of confirmed and completed orders. */
export async function sales(q, f) {
  const group = GROUPING[f.groupBy];
  const where = whereBuilder().raw("o.status in ('confirmed', 'completed')");
  addDateRange(where, 'o.confirmed_at', f, TZ);
  if (f.routeId) where.add('o.route_id = ?', f.routeId);
  if (f.customerId) where.add('o.customer_id = ?', f.customerId);
  if (f.brandId) where.add('p.brand_id = ?', f.brandId);
  if (f.categoryId) where.add('p.category_id = ?', f.categoryId);

  const { rows } = await q.query(
    `select ${group.key} as key, ${group.label} as label,
            count(distinct o.id) as orders, sum(i.quantity) as quantity,
            sum(i.gross_amount) as gross_amount, sum(i.discount_amount) as discount_amount,
            sum(i.vat_amount) as vat_amount, sum(i.line_net) as net_amount
     from sales_order_items i
     join sales_orders o on o.id = i.order_id
     join customers c on c.id = o.customer_id
     join sales_routes r on r.id = o.route_id
     join products p on p.id = i.product_id
     join brands b on b.id = p.brand_id
     join categories cat on cat.id = p.category_id
     ${where.sql}
     group by 1, 2
     order by ${group.byTime ? '1 asc' : 'net_amount desc, 2 asc'}`,
    where.params,
  );
  return rows;
}

export async function orderStatus(q, f) {
  const where = whereBuilder();
  addDateRange(where, 'o.created_at', f, TZ);
  const { rows } = await q.query(
    `select o.status, count(*) as orders, coalesce(sum(o.net_total), 0) as net_amount
     from sales_orders o ${where.sql} group by o.status`,
    where.params,
  );
  return rows;
}

export async function deliveryStatus(q, f) {
  const { rows } = await q.query(
    `select d.status, count(distinct d.id) as deliveries, count(l.id) as orders
     from deliveries d left join delivery_orders l on l.delivery_id = d.id
     where d.scheduled_date >= $1::date and d.scheduled_date <= $2::date
     group by d.status`,
    [f.from, f.to],
  );
  return rows;
}
