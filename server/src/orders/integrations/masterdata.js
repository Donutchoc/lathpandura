/**
 * READ-ONLY access to areas, sales routes and sales rep assignments.
 * These tables belong to the Admin module. Orders must never write to them.
 * If the real table or column names differ, change only this file.
 */

export async function listAreas(q) {
  const { rows } = await q.query(
    `select a.id, a.code, a.name,
            (select count(*) from sales_routes r where r.area_id = a.id and r.is_active) as route_count,
            (select count(*) from customers c where c.area_id = a.id and c.is_active) as customer_count
     from areas a where a.is_active order by a.name`,
  );
  return rows;
}

const ROUTE_SELECT = `
  select r.id, r.code, r.name, r.area_id, a.name as area_name,
         (select count(*) from customers c where c.route_id = r.id and c.is_active) as customer_count,
         rep.sales_rep_id, rep.sales_rep_name
  from sales_routes r
  join areas a on a.id = r.area_id
  left join lateral (
    select u.id as sales_rep_id, u.full_name as sales_rep_name
    from sales_rep_route_assignments ra join users u on u.id = ra.sales_rep_id
    where ra.route_id = r.id and ra.is_active and u.is_active
    order by ra.assigned_from desc limit 1
  ) rep on true`;

export async function listRoutes(q, { areaId } = {}) {
  const { rows } = await q.query(
    `${ROUTE_SELECT} where r.is_active and a.is_active and ($1::bigint is null or r.area_id = $1)
     order by a.name, r.name`,
    [areaId ?? null],
  );
  return rows;
}

export async function getRoute(q, routeId) {
  const { rows } = await q.query(`${ROUTE_SELECT} where r.id = $1 and r.is_active and a.is_active`, [routeId]);
  return rows[0] ?? null;
}

export async function getArea(q, areaId) {
  const { rows } = await q.query('select id, code, name from areas where id = $1 and is_active', [areaId]);
  return rows[0] ?? null;
}

export async function listAssignments(q) {
  const { rows } = await q.query(
    `select ra.id, ra.assigned_from, ra.assigned_to, u.id as sales_rep_id, u.full_name as sales_rep_name,
            u.phone as sales_rep_phone, r.id as route_id, r.code as route_code, r.name as route_name,
            a.id as area_id, a.name as area_name
     from sales_rep_route_assignments ra
     join users u on u.id = ra.sales_rep_id
     join sales_routes r on r.id = ra.route_id
     join areas a on a.id = r.area_id
     where ra.is_active
     order by a.name, r.name, u.full_name`,
  );
  return rows;
}

/** The sales rep currently assigned to a route, or null. */
export async function getSalesRepForRoute(q, routeId) {
  const route = await getRoute(q, routeId);
  return route?.salesRepId ? { id: route.salesRepId, name: route.salesRepName } : null;
}
