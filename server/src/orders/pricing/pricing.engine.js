/**
 * Pure price calculation - no database, no clock (FR-07).
 * All money maths uses decimal.js, never floating point.
 *
 * For each normal line:
 *   gross    = quantity x unit price
 *   discount = promotional % of gross, then customer % of what remains
 *   vat      = VAT % of (gross - discount)
 *   net      = gross - discount + vat
 * Each amount is rounded half-up to 2 decimals per line. Totals are line sums.
 */
import Decimal from 'decimal.js';

const money = (value) => new Decimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
const pct = (value) => new Decimal(value ?? 0);
const ZERO = '0.00';

export function computeLine({ quantity, unitPrice, promoDiscountPct = 0, customerDiscountPct = 0, vatRate = 0, isFreeIssue = false }) {
  if (isFreeIssue || Number(quantity) === 0) {
    return { grossAmount: ZERO, discountAmount: ZERO, vatAmount: ZERO, lineNet: ZERO };
  }
  const gross = money(new Decimal(unitPrice).times(quantity));
  const promo = money(gross.times(pct(promoDiscountPct)).div(100));
  const customer = money(gross.minus(promo).times(pct(customerDiscountPct)).div(100));
  const discount = promo.plus(customer);
  const taxable = gross.minus(discount);
  const vat = money(taxable.times(pct(vatRate)).div(100));
  return {
    grossAmount: gross.toFixed(2),
    discountAmount: discount.toFixed(2),
    vatAmount: vat.toFixed(2),
    lineNet: taxable.plus(vat).toFixed(2),
  };
}

export function sumTotals(lines) {
  const sum = (field) => lines.reduce((acc, line) => acc.plus(line[field]), new Decimal(0)).toFixed(2);
  return {
    grossTotal: sum('grossAmount'),
    discountTotal: sum('discountAmount'),
    vatTotal: sum('vatAmount'),
    netTotal: sum('lineNet'),
  };
}

/** A rule applies when every scope it names matches the product. */
export function ruleApplies(rule, product) {
  return (
    (rule.productId == null || rule.productId === product.id) &&
    (rule.brandId == null || rule.brandId === product.brandId) &&
    (rule.categoryId == null || rule.categoryId === product.categoryId)
  );
}

/** The highest percentage among the matching rules of one kind. */
export function bestPercent(rules, product, kind) {
  let best = new Decimal(0);
  for (const rule of rules) {
    if (rule.kind === kind && ruleApplies(rule, product)) best = Decimal.max(best, rule.percent);
  }
  return best.toFixed(2);
}

/** Free quantities earned by the normal lines: floor(qty / buyQty) x freeQty. */
export function freeIssueQuantities(items, schemes) {
  const free = new Map();
  for (const item of items) {
    for (const scheme of schemes) {
      if (scheme.productId !== item.productId) continue;
      const quantity = Math.floor(item.quantity / scheme.buyQty) * scheme.freeQty;
      if (quantity > 0) free.set(scheme.freeProductId, (free.get(scheme.freeProductId) ?? 0) + quantity);
    }
  }
  return free;
}

/**
 * Builds priced order lines.
 * items:    [{ productId, quantity }]
 * products: Map(productId -> { id, brandId, categoryId, sellingPrice, isVatApplicable })
 */
export function priceOrder({ items, products, vatRate, rules, schemes }) {
  const lines = items.map((item) => {
    const product = products.get(item.productId);
    const rates = {
      unitPrice: new Decimal(product.sellingPrice).toFixed(2),
      promoDiscountPct: bestPercent(rules, product, 'promotional'),
      customerDiscountPct: bestPercent(rules, product, 'customer'),
      vatRate: product.isVatApplicable ? new Decimal(vatRate).toFixed(2) : ZERO,
    };
    return { productId: item.productId, quantity: item.quantity, isFreeIssue: false, ...rates, ...computeLine({ ...item, ...rates }) };
  });

  for (const [productId, quantity] of freeIssueQuantities(items, schemes)) {
    lines.push({
      productId,
      quantity,
      isFreeIssue: true,
      unitPrice: ZERO,
      promoDiscountPct: ZERO,
      customerDiscountPct: ZERO,
      vatRate: ZERO,
      ...computeLine({ quantity, unitPrice: 0, isFreeIssue: true }),
    });
  }

  lines.forEach((line, index) => {
    line.lineNo = index + 1;
  });
  return { lines, totals: sumTotals(lines) };
}

/** Total quantity needed per product, counting normal and free lines. */
export function requiredByProduct(lines) {
  const required = new Map();
  for (const line of lines) required.set(line.productId, (required.get(line.productId) ?? 0) + line.quantity);
  return required;
}
