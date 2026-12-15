import { recordAudit } from '../../core/audit.js';
import { db } from '../../core/db.js';
import { conflict, notFound, unprocessable } from '../../core/errors.js';
import { nextDocumentNo } from '../../core/numbering.js';
import { INVOICEABLE_WAREHOUSE_STATUSES, ORDER_STATUS } from '../constants.js';
import { computeLine, sumTotals } from '../pricing/pricing.engine.js';
import * as ordersRepo from '../sales-orders/sales-orders.repository.js';
import * as repo from './invoices.repository.js';

export const list = (filters) => repo.list(db, filters);

export async function get(invoiceId) {
  const invoice = await repo.findHeader(db, invoiceId);
  if (!invoice) throw notFound('Invoice');
  const items = await repo.findItems(db, invoiceId);
  const adjustments = await repo.findAdjustments(db, invoiceId);
  return { ...invoice, items, adjustments };
}

/**
 * Generates the invoice for an order (FR-10). The order must be confirmed and
 * packed by Warehouse. Quantities are the ISSUED quantities; prices and rates
 * are the ones frozen when the order was confirmed.
 */
export async function generate(actor, orderId) {
  const invoiceId = await db.tx(async (q) => {
    const order = await ordersRepo.lock(q, orderId);
    if (!order) throw notFound('Order');
    if (order.status !== ORDER_STATUS.CONFIRMED) {
      throw conflict('ORDER_NOT_INVOICEABLE', 'Only confirmed orders can be invoiced.');
    }
    if (!INVOICEABLE_WAREHOUSE_STATUSES.includes(order.warehouseStatus)) {
      throw conflict('ORDER_NOT_INVOICEABLE', 'This order can be invoiced after Warehouse has packed it.');
    }
    const existing = await repo.findByOrderId(q, orderId);
    if (existing) throw conflict('ALREADY_INVOICED', `This order already has invoice ${existing.invoiceNo}.`);

    const orderItems = await ordersRepo.findItems(q, orderId);
    const lines = orderItems
      .map((item) => ({ ...item, quantity: item.issuedQty ?? item.quantity }))
      .filter((item) => item.quantity > 0)
      .map((item, index) => ({
        orderItemId: item.id,
        lineNo: index + 1,
        productId: item.productId,
        quantity: item.quantity,
        isFreeIssue: item.isFreeIssue,
        unitPrice: item.unitPrice,
        promoDiscountPct: item.promoDiscountPct,
        customerDiscountPct: item.customerDiscountPct,
        vatRate: item.vatRate,
        ...computeLine(item),
      }));
    if (!lines.length) throw unprocessable('NOTHING_ISSUED', 'Warehouse issued no items for this order, so there is nothing to invoice.');

    const totals = sumTotals(lines);
    const invoiceNo = await nextDocumentNo(q, 'INV');
    const id = await repo.insert(q, { invoiceNo, orderId, customerId: order.customerId, totals, userId: actor.id });
    await repo.insertItems(q, id, lines);
    await recordAudit(q, {
      actor, action: 'invoice.generate', entityType: 'invoice', entityId: id, entityLabel: invoiceNo,
      details: { orderNo: order.orderNo, netTotal: totals.netTotal },
    });
    return id;
  });
  return get(invoiceId);
}
