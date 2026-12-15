/**
 * Stock belongs to the Warehouse module.
 * Orders may READ availability, and may reserve or release stock ONLY through
 * the Warehouse-owned database functions. It never updates the stock table.
 */

/** Map of productId -> available quantity (on hand minus reserved). */
export async function getAvailability(q, productIds) {
  if (!productIds.length) return new Map();
  const { rows } = await q.query(
    `select p.id, coalesce(s.on_hand - s.reserved, 0) as available_qty
     from products p left join stock s on s.product_id = p.id
     where p.id = any($1::bigint[])`,
    [productIds],
  );
  return new Map(rows.map((r) => [r.id, r.availableQty]));
}

const toPayload = (items) =>
  JSON.stringify(items.map((i) => ({ product_id: i.productId, quantity: i.quantity })));

/**
 * Reserves all items or none. Returns the list of short items; an empty list
 * means success. Must run inside the transaction that confirms the order.
 */
export async function reserve(q, items) {
  const { rows } = await q.query('select * from wh_reserve_stock($1::jsonb)', [toPayload(items)]);
  return rows.map((r) => ({ productId: r.shortProductId, requestedQty: r.requestedQty, availableQty: r.availableQty }));
}

export async function release(q, items) {
  await q.query('select wh_release_stock($1::jsonb)', [toPayload(items)]);
}
