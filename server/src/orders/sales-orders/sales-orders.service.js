import { recordAudit } from '../../core/audit.js';
import { db } from '../../core/db.js';
import { AppError, conflict, notFound, unprocessable, validationError } from '../../core/errors.js';
import { notifyRole, notifyUser } from '../../core/notifications/notifications.service.js';
import { nextDocumentNo } from '../../core/numbering.js';
import { ROLES } from '../../core/roles.js';
import { INVOICEABLE_WAREHOUSE_STATUSES, OPEN_DELIVERY_STATUSES, ORDER_STATUS, WAREHOUSE_STATUS } from '../constants.js';
import * as customersRepo from '../customers/customers.repository.js';
import * as inventory from '../integrations/inventory.js';
import * as masterdata from '../integrations/masterdata.js';
import { requiredByProduct } from '../pricing/pricing.engine.js';
import { quote } from '../pricing/pricing.service.js';
import * as repo from './sales-orders.repository.js';

async function loadCustomerForOrder(q, customerId) {
  const customer = await customersRepo.findById(q, customerId);
  if (!customer) throw validationError([{ in: 'body', field: 'customerId', message: 'Choose a registered customer' }]);
  if (!customer.isActive) throw unprocessable('CUSTOMER_INACTIVE', `${customer.shopName} is deactivated. Orders cannot be created for it.`);
  return customer;
}

function assertDraft(order) {
  if (order.status !== ORDER_STATUS.DRAFT) {
    throw conflict('ORDER_NOT_EDITABLE', 'Only unconfirmed orders can be changed.');
  }
}

function assertVersion(order, version) {
  if (order.version !== version) {
    throw conflict('STALE_VERSION', 'This order was changed by someone else. Reload the page and try again.');
  }
}

const toStockItems = (lines) =>
  [...requiredByProduct(lines)].map(([productId, quantity]) => ({ productId, quantity }));

export const list = (filters) => repo.list(db, filters);

/** Prices a possible order without saving it (FR-06, FR-07). */
export async function preview({ customerId, items }) {
  await loadCustomerForOrder(db, customerId);
  return quote(db, { customerId, items });
}

/**
 * Full order view. For a draft, prices and stock are recalculated on every
 * read, so the review screen always shows today's values.
 */
export async function get(orderId) {
  const order = await repo.findHeader(db, orderId);
  if (!order) throw notFound('Order');

  let items = await repo.findItems(db, orderId);
  let stockWarnings = [];
  let pricingIssues = [];

  if (order.status === ORDER_STATUS.DRAFT) {
    const normalItems = items.filter((i) => !i.isFreeIssue).map((i) => ({ productId: i.productId, quantity: i.quantity }));
    try {
      const fresh = await quote(db, { customerId: order.customerId, items: normalItems });
      items = fresh.lines;
      stockWarnings = fresh.stockWarnings;
      Object.assign(order, fresh.totals);
    } catch (err) {
      if (!(err instanceof AppError) || err.code !== 'PRODUCTS_NOT_SELLABLE') throw err;
      pricingIssues = err.details;
    }
  }

  const delivery = await repo.findDelivery(db, orderId);
  const salesRep = await masterdata.getSalesRepForRoute(db, order.routeId);
  const isConfirmed = order.status === ORDER_STATUS.CONFIRMED;
  const onOpenDelivery = Boolean(delivery && OPEN_DELIVERY_STATUSES.includes(delivery.status));

  return {
    ...order,
    items,
    stockWarnings,
    pricingIssues,
    delivery,
    salesRep,
    // The rules live on the server. The screen only shows or hides buttons.
    permissions: {
      canEdit: order.status === ORDER_STATUS.DRAFT,
      canConfirm:
        order.status === ORDER_STATUS.DRAFT && order.customerIsActive && !stockWarnings.length && !pricingIssues.length,
      canCancel:
        order.status === ORDER_STATUS.DRAFT ||
        (isConfirmed && order.warehouseStatus === WAREHOUSE_STATUS.PENDING && !onOpenDelivery),
      canInvoice: isConfirmed && INVOICEABLE_WAREHOUSE_STATUSES.includes(order.warehouseStatus) && !order.invoiceId,
    },
  };
}

export async function history(orderId) {
  if (!(await repo.findHeader(db, orderId))) throw notFound('Order');
  return repo.findHistory(db, orderId);
}

export async function createDraft(actor, { customerId, items, notes }) {
  const orderId = await db.tx(async (q) => {
    const customer = await loadCustomerForOrder(q, customerId);
    const priced = await quote(q, { customerId, items });
    const orderNo = await nextDocumentNo(q, 'SO');
    const id = await repo.insertOrder(q, { orderNo, customerId, routeId: customer.routeId, notes, totals: priced.totals, userId: actor.id });
    await repo.replaceItems(q, id, priced.lines);
    await repo.insertHistory(q, { orderId: id, fromStatus: null, toStatus: ORDER_STATUS.DRAFT, userId: actor.id });
    await recordAudit(q, {
      actor, action: 'order.create', entityType: 'sales_order', entityId: id, entityLabel: orderNo,
      details: { customer: customer.shopName, lines: items.length, netTotal: priced.totals.netTotal },
    });
    return id;
  });
  return get(orderId);
}

export async function updateDraft(actor, orderId, { customerId, items, notes, version }) {
  await db.tx(async (q) => {
    const order = await repo.lock(q, orderId);
    if (!order) throw notFound('Order');
    assertDraft(order);
    assertVersion(order, version);
    const customer = await loadCustomerForOrder(q, customerId);
    const priced = await quote(q, { customerId, items });
    await repo.updateDraft(q, orderId, { customerId, routeId: customer.routeId, notes, totals: priced.totals, userId: actor.id });
    await repo.replaceItems(q, orderId, priced.lines);
    await recordAudit(q, {
      actor, action: 'order.update', entityType: 'sales_order', entityId: orderId, entityLabel: order.orderNo,
      details: { customer: customer.shopName, lines: items.length, netTotal: priced.totals.netTotal },
    });
  });
  return get(orderId);
}

/**
 * Confirms a draft (FR-08). Everything happens in one transaction:
 * lock the order -> price it again and freeze the prices -> reserve stock ->
 * change status -> history, audit, notifications. If stock is short, nothing
 * is saved and the caller gets the list of short products.
 */
export async function confirm(actor, orderId, { version }) {
  await db.tx(async (q) => {
    const order = await repo.lock(q, orderId);
    if (!order) throw notFound('Order');
    assertDraft(order);
    assertVersion(order, version);
    const customer = await loadCustomerForOrder(q, order.customerId);

    const current = await repo.findItems(q, orderId);
    const items = current.filter((i) => !i.isFreeIssue).map((i) => ({ productId: i.productId, quantity: i.quantity }));
    if (!items.length) throw unprocessable('ORDER_EMPTY', 'Add at least one product before confirming.');

    const priced = await quote(q, { customerId: order.customerId, items });
    const shortages = await inventory.reserve(q, toStockItems(priced.lines));
    if (shortages.length) {
      const names = new Map(priced.lines.map((l) => [l.productId, l.productName]));
      throw conflict(
        'INSUFFICIENT_STOCK',
        'There is not enough stock to confirm this order.',
        shortages.map((s) => ({ ...s, productName: names.get(s.productId) })),
      );
    }

    await repo.replaceItems(q, orderId, priced.lines);
    await repo.markConfirmed(q, orderId, { totals: priced.totals, userId: actor.id });
    await repo.insertHistory(q, { orderId, fromStatus: ORDER_STATUS.DRAFT, toStatus: ORDER_STATUS.CONFIRMED, userId: actor.id });
    await recordAudit(q, {
      actor, action: 'order.confirm', entityType: 'sales_order', entityId: orderId, entityLabel: order.orderNo,
      details: { customer: customer.shopName, netTotal: priced.totals.netTotal },
    });

    const message = {
      type: 'order.confirmed',
      title: `Order ${order.orderNo} confirmed`,
      body: `${customer.shopName} - ${customer.routeName}`,
      entityType: 'sales_order',
      entityId: orderId,
    };
    const rep = await masterdata.getSalesRepForRoute(q, order.routeId);
    await notifyUser(q, rep?.id, message);
    // Forward the confirmed order to the Warehouse Manager for processing.
    await notifyRole(q, ROLES.WAREHOUSE_MANAGER, { ...message, title: `New order to process: ${order.orderNo}` });
  });
  return get(orderId);
}

/**
 * Cancels an order with a reason (FR-08). Allowed for a draft, and for a
 * confirmed order only while Warehouse has not started and no delivery is open.
 */
export async function cancel(actor, orderId, { reason }) {
  await db.tx(async (q) => {
    const order = await repo.lock(q, orderId);
    if (!order) throw notFound('Order');

    const wasConfirmed = order.status === ORDER_STATUS.CONFIRMED;
    if (order.status !== ORDER_STATUS.DRAFT && !wasConfirmed) {
      throw conflict('ORDER_NOT_CANCELLABLE', `A ${order.status} order cannot be cancelled.`);
    }
    if (wasConfirmed) {
      if (order.warehouseStatus !== WAREHOUSE_STATUS.PENDING) {
        throw conflict('ORDER_NOT_CANCELLABLE', 'Warehouse has already started processing this order, so it cannot be cancelled.');
      }
      const delivery = await repo.findDelivery(q, orderId);
      if (delivery && OPEN_DELIVERY_STATUSES.includes(delivery.status)) {
        throw conflict('ORDER_NOT_CANCELLABLE', `This order is on delivery ${delivery.deliveryNo}, so it cannot be cancelled.`);
      }
      await inventory.release(q, toStockItems(await repo.findItems(q, orderId)));
    }

    await repo.markCancelled(q, orderId, { reason, userId: actor.id });
    await repo.insertHistory(q, { orderId, fromStatus: order.status, toStatus: ORDER_STATUS.CANCELLED, reason, userId: actor.id });
    await recordAudit(q, {
      actor, action: 'order.cancel', entityType: 'sales_order', entityId: orderId, entityLabel: order.orderNo,
      details: { reason, previousStatus: order.status },
    });

    if (wasConfirmed) {
      const message = { type: 'order.cancelled', title: `Order ${order.orderNo} cancelled`, body: reason, entityType: 'sales_order', entityId: orderId };
      const rep = await masterdata.getSalesRepForRoute(q, order.routeId);
      await notifyUser(q, rep?.id, message);
      await notifyRole(q, ROLES.WAREHOUSE_MANAGER, message);
    }
  });
  return get(orderId);
}

/** Called after delivery updates and adjustment approvals. Never by a button. */
export async function completeIfFullyDelivered(q, orderId) {
  const completed = await repo.completeIfFullyDelivered(q, orderId);
  if (completed) {
    await repo.insertHistory(q, { orderId, fromStatus: ORDER_STATUS.CONFIRMED, toStatus: ORDER_STATUS.COMPLETED, reason: 'All items delivered' });
  }
  return completed;
}
