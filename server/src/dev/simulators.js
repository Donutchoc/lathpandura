/**
 * DEVELOPMENT ONLY - stands in for the other modules while they are not built.
 *
 * The Order Manager cannot change warehouse, delivery or finance statuses, so
 * to test those screens something must play Warehouse, the mobile app and
 * Finance. These functions do that. They are used by scripts/simulate.js and
 * by the automated tests. Nothing here is reachable through the API.
 */
import { db } from '../core/db.js';
import { notFound, unprocessable } from '../core/errors.js';
import { notifyRole } from '../core/notifications/notifications.service.js';
import { ROLES } from '../core/roles.js';
import { createRequest } from '../orders/adjustments/adjustments.service.js';
import { DELIVERY_STATUS, ORDER_STATUS, PAYMENT_STATUSES, VERIFICATION_STATUSES, WAREHOUSE_FLOW } from '../orders/constants.js';
import { completeIfFullyDelivered } from '../orders/sales-orders/sales-orders.service.js';

/** Plays the Warehouse module: moves an order through picking -> dispatched. */
export async function setWarehouseStatus({ orderNo, status, short = false }) {
  if (!WAREHOUSE_FLOW.includes(status) || status === 'pending') {
    throw unprocessable('BAD_STATUS', `Status must be one of: ${WAREHOUSE_FLOW.slice(1).join(', ')}`);
  }
  return db.tx(async (q) => {
    const { rows } = await q.query('select id, status, warehouse_status from sales_orders where order_no = $1 for update', [orderNo]);
    const order = rows[0];
    if (!order) throw notFound(`Order ${orderNo}`);
    if (order.status !== ORDER_STATUS.CONFIRMED) throw unprocessable('NOT_CONFIRMED', 'Warehouse only processes confirmed orders.');
    if (WAREHOUSE_FLOW.indexOf(status) <= WAREHOUSE_FLOW.indexOf(order.warehouseStatus)) {
      throw unprocessable('BAD_STATUS', `Order is already "${order.warehouseStatus}". Choose a later status.`);
    }

    const isPackedOrLater = WAREHOUSE_FLOW.indexOf(status) >= WAREHOUSE_FLOW.indexOf('packed');
    if (isPackedOrLater) {
      // Issue everything that is not issued yet.
      await q.query('update sales_order_items set issued_qty = quantity where order_id = $1 and issued_qty is null', [order.id]);
      if (short) {
        // --short: Warehouse could issue one unit less on the first line.
        await q.query(
          `update sales_order_items set issued_qty = greatest(quantity - 1, 0)
           where id = (select id from sales_order_items where order_id = $1 and not is_free_issue order by line_no limit 1)`,
          [order.id],
        );
      }
    }
    if (status === 'dispatched') {
      // Goods leave the warehouse: remove them from stock and from the reservation.
      await q.query(
        `update stock s set on_hand = greatest(s.on_hand - t.issued, 0), reserved = greatest(s.reserved - t.ordered, 0), updated_at = now()
         from (select product_id, sum(coalesce(issued_qty, quantity)) as issued, sum(quantity) as ordered
               from sales_order_items where order_id = $1 group by product_id) t
         where s.product_id = t.product_id`,
        [order.id],
      );
    }

    await q.query('update sales_orders set warehouse_status = $2, warehouse_updated_at = now() where id = $1', [order.id, status]);
    await notifyRole(q, ROLES.ORDER_MANAGER, {
      type: 'warehouse.status',
      title: `Order ${orderNo}: ${status}`,
      body: status === 'packed' ? 'Packed by Warehouse. The order can now be invoiced.' : `Warehouse status changed to ${status}.`,
      entityType: 'sales_order',
      entityId: order.id,
    });
    return `Order ${orderNo} warehouse status: ${order.warehouseStatus} -> ${status}${short && isPackedOrLater ? ' (one unit short on line 1)' : ''}`;
  });
}

const DELIVERY_NEXT = {
  scheduled: ['dispatched', 'failed'],
  dispatched: ['in_transit', 'delivered', 'partially_delivered', 'failed'],
  in_transit: ['delivered', 'partially_delivered', 'failed'],
};

/** Plays the sales rep's mobile app: delivery progress and delivered quantities. */
export async function setDeliveryStatus({ deliveryNo, status }) {
  return db.tx(async (q) => {
    const { rows } = await q.query('select id, status from deliveries where delivery_no = $1 for update', [deliveryNo]);
    const delivery = rows[0];
    if (!delivery) throw notFound(`Delivery ${deliveryNo}`);
    const allowed = DELIVERY_NEXT[delivery.status] ?? [];
    if (!allowed.includes(status)) {
      throw unprocessable('BAD_STATUS', `Delivery is "${delivery.status}". Next status can be: ${allowed.join(', ') || 'none (finished)'}`);
    }

    const links = await q.query('select id, order_id from delivery_orders where delivery_id = $1 order by order_id', [delivery.id]);
    const orderIds = links.rows.map((l) => l.orderId);
    // "Due" quantity: invoiced if an invoice exists, else issued, else ordered.
    const setDelivered = (ids) =>
      q.query(
        `update sales_order_items i set delivered_qty = coalesce(ii.quantity, i.issued_qty, i.quantity)
         from sales_order_items x left join invoice_items ii on ii.order_item_id = x.id
         where i.id = x.id and x.order_id = any($1::bigint[])`,
        [ids],
      );

    if (status === DELIVERY_STATUS.DELIVERED) {
      await setDelivered(orderIds);
      await q.query("update delivery_orders set delivery_status = 'delivered' where delivery_id = $1", [delivery.id]);
    } else if (status === DELIVERY_STATUS.PARTIALLY_DELIVERED) {
      // Everything is delivered, except one unit of the first line of the first order.
      await setDelivered(orderIds);
      await q.query(
        `update sales_order_items set delivered_qty = greatest(delivered_qty - 1, 0)
         where id = (select id from sales_order_items where order_id = $1 and not is_free_issue order by line_no limit 1)`,
        [orderIds[0]],
      );
      await q.query("update delivery_orders set delivery_status = 'delivered' where delivery_id = $1", [delivery.id]);
      await q.query("update delivery_orders set delivery_status = 'partially_delivered' where delivery_id = $1 and order_id = $2", [delivery.id, orderIds[0]]);
    } else if (status === DELIVERY_STATUS.FAILED) {
      await q.query("update delivery_orders set delivery_status = 'failed' where delivery_id = $1", [delivery.id]);
    }

    await q.query('update deliveries set status = $2 where id = $1', [delivery.id, status]);

    let completed = 0;
    if ([DELIVERY_STATUS.DELIVERED, DELIVERY_STATUS.PARTIALLY_DELIVERED].includes(status)) {
      for (const orderId of orderIds) if (await completeIfFullyDelivered(q, orderId)) completed += 1;
    }

    await notifyRole(q, ROLES.ORDER_MANAGER, {
      type: 'delivery.status',
      title: `Delivery ${deliveryNo}: ${status.replaceAll('_', ' ')}`,
      body: `Update from the sales representative. ${completed ? `${completed} order(s) completed.` : ''}`.trim(),
      entityType: 'delivery',
      entityId: delivery.id,
    });
    return `Delivery ${deliveryNo}: ${delivery.status} -> ${status}. Orders completed: ${completed}`;
  });
}

/** Plays a sales rep submitting an invoice adjustment request from the mobile app. */
export async function requestAdjustment({ invoiceNo, increase = false }) {
  return db.tx(async (q) => {
    const { rows } = await q.query(
      `select inv.id, o.route_id from invoices inv join sales_orders o on o.id = inv.order_id where inv.invoice_no = $1`,
      [invoiceNo],
    );
    const invoice = rows[0];
    if (!invoice) throw notFound(`Invoice ${invoiceNo}`);

    const rep = await q.query(
      `select coalesce(
         (select ra.sales_rep_id from sales_rep_route_assignments ra where ra.route_id = $1 and ra.is_active order by ra.assigned_from desc limit 1),
         (select id from users where role_key = 'sales_rep' and is_active order by id limit 1)) as id`,
      [invoice.routeId],
    );
    if (!rep.rows[0].id) throw unprocessable('NO_SALES_REP', 'There is no sales rep user to send the request.');

    const line = await q.query(
      `select ii.id, ii.quantity, oi.delivered_qty from invoice_items ii join sales_order_items oi on oi.id = ii.order_item_id
       where ii.invoice_id = $1 and not ii.is_free_issue order by ii.line_no limit 1`,
      [invoice.id],
    );
    const item = line.rows[0];
    if (!item) throw unprocessable('NO_LINES', 'The invoice has no lines to adjust.');

    let requestedQty;
    if (increase) requestedQty = item.quantity + 2;
    else if (item.deliveredQty > 0 && item.deliveredQty < item.quantity) requestedQty = item.deliveredQty;
    else requestedQty = Math.max(item.quantity - 1, 0);

    const result = await createRequest(q, {
      invoiceId: invoice.id,
      requestedBy: rep.rows[0].id,
      reason: increase ? 'Customer asked for extra units at delivery' : 'Customer accepted fewer units than invoiced',
      items: [{ invoiceItemId: item.id, requestedQty, reason: increase ? 'Extra quantity requested' : 'Damaged / not accepted' }],
    });
    return `Adjustment request ${result.adjustmentNo} created for ${invoiceNo}: quantity ${item.quantity} -> ${requestedQty}`;
  });
}

/** Plays the Finance module: invoice verification and payment status. */
export async function setFinanceStatus({ invoiceNo, status }) {
  const column = VERIFICATION_STATUSES.includes(status) ? 'verification_status' : PAYMENT_STATUSES.includes(status) ? 'payment_status' : null;
  if (!column || status === 'pending') {
    throw unprocessable('BAD_STATUS', 'Status must be one of: verified, rejected, unpaid, partially_paid, paid');
  }
  const { rowCount } = await db.query(`update invoices set ${column} = $2 where invoice_no = $1`, [invoiceNo, status]);
  if (!rowCount) throw notFound(`Invoice ${invoiceNo}`);
  return `Invoice ${invoiceNo} ${column.replace('_', ' ')}: ${status}`;
}
