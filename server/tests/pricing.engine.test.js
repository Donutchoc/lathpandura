import { describe, expect, it } from 'vitest';
import { bestPercent, computeLine, freeIssueQuantities, priceOrder, sumTotals } from '../src/orders/pricing/pricing.engine.js';

describe('computeLine', () => {
  it('applies promotional discount first, then customer discount on the rest, then VAT', () => {
    // gross 19000.00; promo 5% = 950.00; customer 3% of 18050.00 = 541.50
    // taxable 17508.50; VAT 18% = 3151.53; net 20660.03
    expect(computeLine({ quantity: 2, unitPrice: '9500.00', promoDiscountPct: '5', customerDiscountPct: '3', vatRate: '18' })).toEqual({
      grossAmount: '19000.00',
      discountAmount: '1491.50',
      vatAmount: '3151.53',
      lineNet: '20660.03',
    });
  });

  it('rounds half up to 2 decimals', () => {
    // 3 x 33.335 = 100.005 -> 100.01
    expect(computeLine({ quantity: 3, unitPrice: '33.335' }).grossAmount).toBe('100.01');
    // VAT 18% of 0.25 = 0.045 -> 0.05
    expect(computeLine({ quantity: 1, unitPrice: '0.25', vatRate: '18' }).vatAmount).toBe('0.05');
  });

  it('has no floating point errors', () => {
    expect(computeLine({ quantity: 3, unitPrice: '0.10' }).grossAmount).toBe('0.30');
  });

  it('prices a free-issue line and a zero quantity at zero', () => {
    const zero = { grossAmount: '0.00', discountAmount: '0.00', vatAmount: '0.00', lineNet: '0.00' };
    expect(computeLine({ quantity: 5, unitPrice: '100', vatRate: '18', isFreeIssue: true })).toEqual(zero);
    expect(computeLine({ quantity: 0, unitPrice: '100', vatRate: '18' })).toEqual(zero);
  });
});

describe('discount rules', () => {
  const product = { id: 1, brandId: 10, categoryId: 20 };
  const rules = [
    { kind: 'promotional', percent: '5.00', productId: null, brandId: 10, categoryId: null },
    { kind: 'promotional', percent: '8.00', productId: 1, brandId: null, categoryId: null },
    { kind: 'promotional', percent: '50.00', productId: 2, brandId: null, categoryId: null },
    { kind: 'promotional', percent: '20.00', productId: null, brandId: 10, categoryId: 99 },
    { kind: 'customer', percent: '3.00', productId: null, brandId: null, categoryId: null },
  ];

  it('uses the highest matching rule of each kind', () => {
    expect(bestPercent(rules, product, 'promotional')).toBe('8.00');
    expect(bestPercent(rules, product, 'customer')).toBe('3.00');
  });

  it('returns 0 when nothing matches', () => {
    expect(bestPercent(rules, { id: 7, brandId: 70, categoryId: 71 }, 'promotional')).toBe('0.00');
  });
});

describe('free issue', () => {
  const schemes = [{ productId: 1, buyQty: 10, freeProductId: 1, freeQty: 1 }];

  it('gives floor(quantity / buyQty) x freeQty', () => {
    expect(freeIssueQuantities([{ productId: 1, quantity: 9 }], schemes).size).toBe(0);
    expect(freeIssueQuantities([{ productId: 1, quantity: 10 }], schemes).get(1)).toBe(1);
    expect(freeIssueQuantities([{ productId: 1, quantity: 25 }], schemes).get(1)).toBe(2);
  });
});

describe('priceOrder', () => {
  const products = new Map([
    [1, { id: 1, brandId: 10, categoryId: 20, sellingPrice: '1450.00', isVatApplicable: true }],
    [2, { id: 2, brandId: 11, categoryId: 21, sellingPrice: '2400.00', isVatApplicable: false }],
  ]);
  const result = priceOrder({
    items: [{ productId: 1, quantity: 20 }, { productId: 2, quantity: 1 }],
    products,
    vatRate: '18.00',
    rules: [],
    schemes: [{ productId: 1, buyQty: 10, freeProductId: 1, freeQty: 1 }],
  });

  it('adds free-issue lines at price 0 and numbers the lines', () => {
    expect(result.lines.map((l) => [l.lineNo, l.productId, l.quantity, l.isFreeIssue])).toEqual([
      [1, 1, 20, false],
      [2, 2, 1, false],
      [3, 1, 2, true],
    ]);
    expect(result.lines[2].lineNet).toBe('0.00');
  });

  it('charges no VAT on a product that is not VAT applicable', () => {
    expect(result.lines[1].vatRate).toBe('0.00');
    expect(result.lines[1].vatAmount).toBe('0.00');
  });

  it('totals are the sum of the lines', () => {
    // line 1: 29000.00 + VAT 5220.00 = 34220.00; line 2: 2400.00
    expect(result.totals).toEqual({ grossTotal: '31400.00', discountTotal: '0.00', vatTotal: '5220.00', netTotal: '36620.00' });
    expect(sumTotals(result.lines)).toEqual(result.totals);
  });
});
