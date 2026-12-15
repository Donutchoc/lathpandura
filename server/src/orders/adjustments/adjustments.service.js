import Decimal from 'decimal.js';
import { recordAudit } from '../../core/audit.js';
import { db } from '../../core/db.js';
import { conflict, notFound, unprocessable } from '../../core/errors.js';
import { notifyRole, notifyUser } from '../../core/notifications/notifications.service.js';
import { nextDocumentNo } from '../../core/numbering.js';
import { ROLES } from '../../core/roles.js';
import { ADJUSTMENT_STATUS } from '../constants.js';
import * as invoicesRepo from '../invoices/invoices.repository.js';
import { computeLine, sumTotals } from '../pricing/pricing.engine.js';
import { completeIfFullyDelivered } from '../sales-orders/sales-orders.service.js';
import * as repo from './adjustments.repository.js';

export const list = (filters) => repo.list(db, filters);

/** Invoice lines with the requested quantities applied, priced with the frozen rates. */
function applyRequest(invoiceItems, requestItems) {
  const requested = new Map(requestItems.map((r) => [r.invoiceItemId, r.requestedQty]));
  return invoiceItems.map((line) => {
    if (!requested.has(line.id)) return line;
    const quantity = requested.get(line.id);
    return { ...line, quantity, ...computeLine({ ...line, quantity }) };
  });
}

export async function get(adjustmentId) {
  const header = await repo.findHeader(db, adjustmentId);
  if (!header) throw notFound('Adjustment request');
  const items = await repo.findItems(db, adjustmentId);
  const isPending = header.status === ADJUSTMENT_STATUS.PENDING;

  const detailed = items.map((item) => {
    const original = computeLine({ ...item, quantity: item.originalQty });
    const revised = computeLine({ ...item, quantity: item.requestedQty });
    return {
      ...item,
      originalLineNet: original.lineNet,
      requestedLineNet: revised.lineNet,
      difference: new Decimal(revised.lineNet).minus(original.lineNet).toFixed(2),
    };
  });

  // For an open request, show what the invoice total would become.
  let revisedNetTotal = header.newNetTotal;
  if (isPending) {
    const invoiceItems = await invoicesRepo.findItems(db, header.invoiceId);
    revisedNetTotal = sumTotals(applyRequest(invoiceItems, items)).netTotal;
  }

  return {
    ...header,
    items: detailed,
    currentNetTotal: isPending ? header.invoiceNetTotal : header.oldNetTotal,
    revisedNetTotal,
    needsMoreStock: items.some((i) => i.requestedQty > i.originalQty),
    permissions: { canDecide: isPending },
  };
}

async function lockPending(q, adjustmentId) {
  const adjustment = await repo.lock(q, adjustmentId);
  if (!adjustment) throw notFound('Adjustment request');
  if (adjustment.status !== ADJUSTMENT_STATUS.PENDING) {
    throw conflict('ALREADY_DECIDED', `This request was already ${adjustment.status}.`);
  }
  return adjustment;
}

/**
 * Approves a request (FR-13): the invoice lines get the requested quantities,
 * amounts are recalculated with the prices frozen at confirmation, and the
 * invoice revision goes up by one. The request itself is kept as history.
 */
export async function approve(actor, adjustmentId) {
  await db.tx(async (q) => {
    const adjustment = await lockPending(q, adjustmentId);
    const invoice = await invoicesRepo.lock(q, adjustment.invoiceId);
    const requestItems = await repo.findItems(q, adjustmentId);
    const invoiceItems = await invoicesRepo.findItems(q, invoice.id);

    const revised = applyRequest(invoiceItems, requestItems);
    const changedIds = new Set(requestItems.map((r) => r.invoiceItemId));
    for (const line of revised) {
      if (changedIds.has(line.id)) await invoicesRepo.updateItemAmounts(q, line.id, line);
    }
    const totals = sumTotals(revised);
    await invoicesRepo.updateTotals(q, invoice.id, totals);
    await repo.markApproved(q, adjustmentId, { userId: actor.id, oldNetTotal: invoice.netTotal, newNetTotal: totals.netTotal });

    await recordAudit(q, {
      actor, action: 'adjustment.approve', entityType: 'invoice_adjustment', entityId: adjustmentId, entityLabel: adjustment.adjustmentNo,
      details: {
        invoiceNo: invoice.invoiceNo,
        oldNetTotal: invoice.netTotal,
        newNetTotal: totals.netTotal,
        lines: requestItems.map((r) => ({ product: r.productName, from: r.originalQty, to: r.requestedQty })),
      },
    });

    await notifyUser(q, adjustment.requestedBy, {
      type: 'adjustment.approved',
      title: `Adjustment ${adjustment.adjustmentNo} approved`,
      body: `Invoice ${invoice.invoiceNo}: new total LKR ${totals.netTotal}`,
      entityType: 'invoice_adjustment',
      entityId: adjustmentId,
    });

    const increases = requestItems.filter((r) => r.requestedQty > r.originalQty);
    if (increases.length) {
      await notifyRole(q, ROLES.WAREHOUSE_MANAGER, {
        type: 'stock.additional_required',
        title: `Additional stock needed for invoice ${invoice.invoiceNo}`,
        body: increases.map((r) => `${r.productName}: +${r.requestedQty - r.originalQty} ${r.unit}`).join(', '),
        entityType: 'invoice',
        entityId: invoice.id,
      });
    }

    // A reduced invoice may now be fully delivered.
    await completeIfFullyDelivered(q, invoice.orderId);
  });
  return get(adjustmentId);
}

export async function reject(actor, adjustmentId, { reason }) {
  await db.tx(async (q) => {
    const adjustment = await lockPending(q, adjustmentId);
    await repo.markRejected(q, adjustmentId, { userId: actor.id, reason });
    await recordAudit(q, {
      actor, action: 'adjustment.reject', entityType: 'invoice_adjustment', entityId: adjustmentId, entityLabel: adjustment.adjustmentNo,
      details: { reason },
    });
    await notifyUser(q, adjustment.requestedBy, {
      type: 'adjustment.rejected',
      title: `Adjustment ${adjustment.adjustmentNo} rejected`,
      body: reason,
      entityType: 'invoice_adjustment',
      entityId: adjustmentId,
    });
  });
  return get(adjustmentId);
}

/**
 * Creates a request on behalf of a sales rep. The Order Manager cannot call
 * this: it has no HTTP route in the Orders module. It is here so the mobile
 * API (and the dev simulator) use one set of rules.
 * items: [{ invoiceItemId, requestedQty, reason? }]
 */
export async function createRequest(q, { invoiceId, requestedBy, reason, items }) {
  const invoice = await invoicesRepo.lock(q, invoiceId);
  if (!invoice) throw notFound('Invoice');
  if (await repo.hasPending(q, invoiceId)) {
    throw conflict('REQUEST_PENDING', 'This invoice already has an open adjustment request.');
  }
  const invoiceItems = new Map((await invoicesRepo.findItems(q, invoiceId)).map((i) => [i.id, i]));

  const lines = items.map((item) => {
    const line = invoiceItems.get(item.invoiceItemId);
    if (!line) throw unprocessable('INVALID_ITEM', 'An item does not belong to this invoice.');
    return { invoiceItemId: line.id, productId: line.productId, originalQty: line.quantity, requestedQty: item.requestedQty, reason: item.reason };
  });
  if (!lines.some((l) => l.requestedQty !== l.originalQty)) {
    throw unprocessable('NO_CHANGE', 'The request does not change any quantity.');
  }

  const adjustmentNo = await nextDocumentNo(q, 'ADJ');
  const adjustmentId = await repo.insert(q, { adjustmentNo, invoiceId, requestedBy, reason });
  for (const line of lines) await repo.insertItem(q, adjustmentId, line);

  await notifyRole(q, ROLES.ORDER_MANAGER, {
    type: 'adjustment.requested',
    title: `Adjustment request ${adjustmentNo}`,
    body: `Invoice ${invoice.invoiceNo}: ${reason}`,
    entityType: 'invoice_adjustment',
    entityId: adjustmentId,
  });
  return { id: adjustmentId, adjustmentNo };
}
