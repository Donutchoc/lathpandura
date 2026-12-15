import { unprocessable } from '../../core/errors.js';
import * as catalog from '../integrations/catalog.js';
import * as inventory from '../integrations/inventory.js';
import { priceOrder, requiredByProduct } from './pricing.engine.js';

/**
 * Prices a list of { productId, quantity } for a customer and checks stock.
 * Nothing is saved. The browser never sends prices - they always come from here.
 *
 * Returns { lines, totals, stockWarnings }. stockWarnings lists products where
 * the needed quantity (normal + free issue) is more than the available stock.
 */
export async function quote(q, { customerId, items }) {
  const productIds = items.map((i) => i.productId);
  const pricing = await catalog.getPricingData(q, { productIds, customerId });

  const problems = [];
  for (const item of items) {
    const product = pricing.products.get(item.productId);
    if (!product) problems.push({ productId: item.productId, message: 'Product does not exist' });
    else if (!product.isActive) problems.push({ productId: item.productId, message: `${product.name} is no longer sold` });
    else if (product.sellingPrice == null) problems.push({ productId: item.productId, message: `${product.name} has no selling price` });
  }
  if (problems.length) {
    throw unprocessable('PRODUCTS_NOT_SELLABLE', 'Some products cannot be ordered.', problems);
  }

  const { lines, totals } = priceOrder({ items, ...pricing });

  const required = requiredByProduct(lines);
  const allIds = [...required.keys()];
  const [available, labels] = await Promise.all([
    inventory.getAvailability(q, allIds),
    catalog.getProductLabels(q, allIds),
  ]);

  const stockWarnings = [];
  for (const [productId, requestedQty] of required) {
    const availableQty = available.get(productId) ?? 0;
    if (requestedQty > availableQty) {
      stockWarnings.push({ productId, productName: labels.get(productId)?.name, requestedQty, availableQty });
    }
  }

  return {
    lines: lines.map((line) => ({
      ...line,
      productCode: labels.get(line.productId)?.code,
      productName: labels.get(line.productId)?.name,
      unit: labels.get(line.productId)?.unit,
      availableQty: available.get(line.productId) ?? 0,
    })),
    totals,
    stockWarnings,
  };
}
