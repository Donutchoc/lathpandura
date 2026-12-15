import { likePattern, offsetOf, orderBy, paginate, whereBuilder } from '../../core/sql.js';

const SELECT = `
  select c.id, c.code, c.shop_name, c.contact_no, c.address, c.is_active, c.created_at, c.updated_at,
         c.channel_code, ch.name as channel_name, c.type_code, ty.name as type_name,
         c.area_id, a.name as area_name, c.route_id, r.name as route_name, r.code as route_code
  from customers c
  join customer_channels ch on ch.code = c.channel_code
  join customer_types ty on ty.code = c.type_code
  join areas a on a.id = c.area_id
  join sales_routes r on r.id = c.route_id`;

const SORT_COLUMNS = { shopName: 'x.shop_name', code: 'x.code', createdAt: 'x.created_at' };

export async function list(q, f) {
  const where = whereBuilder();
  if (f.search) {
    where.add("(c.shop_name ilike ? escape '\\' or c.code ilike ? escape '\\' or c.contact_no ilike ? escape '\\')", likePattern(f.search));
  }
  if (f.channelCode) where.add('c.channel_code = ?', f.channelCode);
  if (f.typeCode) where.add('c.type_code = ?', f.typeCode);
  if (f.areaId) where.add('c.area_id = ?', f.areaId);
  if (f.routeId) where.add('c.route_id = ?', f.routeId);
  if (f.isActive !== undefined) where.add('c.is_active = ?', f.isActive);

  const { rows } = await q.query(
    `select x.*, count(*) over() as total_count from (${SELECT} ${where.sql}) x
     order by ${orderBy(f.sort, f.order, SORT_COLUMNS, 'shopName')}, x.id
     limit ${where.param(f.limit)} offset ${where.param(offsetOf(f))}`,
    where.params,
  );
  return paginate(rows, f);
}

export async function findById(q, customerId, { forUpdate = false } = {}) {
  const { rows } = await q.query(`${SELECT} where c.id = $1 ${forUpdate ? 'for update of c' : ''}`, [customerId]);
  return rows[0] ?? null;
}

export async function insert(q, data, userId) {
  const { rows } = await q.query(
    `insert into customers (code, shop_name, contact_no, address, channel_code, type_code, area_id, route_id, created_by, updated_by)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9) returning id`,
    [data.code, data.shopName, data.contactNo, data.address, data.channelCode, data.typeCode, data.areaId, data.routeId, userId],
  );
  return rows[0].id;
}

export async function update(q, customerId, data, userId) {
  await q.query(
    `update customers set shop_name = $2, contact_no = $3, address = $4, channel_code = $5, type_code = $6,
            area_id = $7, route_id = $8, updated_by = $9
     where id = $1`,
    [customerId, data.shopName, data.contactNo, data.address, data.channelCode, data.typeCode, data.areaId, data.routeId, userId],
  );
}

export async function setActive(q, customerId, isActive, userId) {
  await q.query('update customers set is_active = $2, updated_by = $3 where id = $1', [customerId, isActive, userId]);
}

export async function lookups(q) {
  const channels = await q.query('select code, name from customer_channels order by sort_order, name');
  const types = await q.query('select code, name from customer_types order by sort_order, name');
  return { channels: channels.rows, types: types.rows };
}

export async function lookupExists(q, table, code) {
  const tableName = table === 'channel' ? 'customer_channels' : 'customer_types';
  const { rowCount } = await q.query(`select 1 from ${tableName} where code = $1`, [code]);
  return rowCount > 0;
}
