/**
 * READ-ONLY access to products, brands, categories (Warehouse) and to
 * prices, discounts, free-issue rules and VAT (Finance).
 * Orders must never write to these tables. If the real table or column names
 * differ, change only this file.
 */
import { SQL_TODAY } from '../../core/config.js';
import { likePattern, offsetOf, paginate, whereBuilder } from '../../core/sql.js';

const CURRENT_PRICE = `
  left join lateral (
    select pp.selling_price from product_prices pp
    where pp.product_id = p.id and pp.effective_from <= ${SQL_TODAY}
      and (pp.effective_to is null or pp.effective_to >= ${SQL_TODAY})
    order by pp.effective_from desc limit 1
  ) price on true`;

const PRODUCT_SELECT = `
  select p.id, p.code, p.name, p.unit, p.is_vat_applicable, p.is_active,
         p.brand_id, b.name as brand_name, p.category_id, c.name as category_name,
         price.selling_price, coalesce(s.on_hand - s.reserved, 0) as available_qty
  from products p
  join brands b on b.id = p.brand_id
  join categories c on c.id = p.category_id
  left join stock s on s.product_id = p.id
  ${CURRENT_PRICE}`;

/** Product search for the order screen (FR-05). Only sellable products. */
export async function searchProducts(q, { search, brandId, categoryId, page, limit }) {
  const where = whereBuilder().raw('p.is_active').raw('price.selling_price is not null');
  if (search) where.add("(p.name ilike ? escape '\\' or p.code ilike ? escape '\\')", likePattern(search));
  if (brandId) where.add('p.brand_id = ?', brandId);
  if (categoryId) where.add('p.category_id = ?', categoryId);
  const { rows } = await q.query(
    `select x.*, count(*) over() as total_count from (${PRODUCT_SELECT} ${where.sql}) x
     order by x.name limit ${where.param(limit)} offset ${where.param(offsetOf({ page, limit }))}`,
    where.params,
  );
  return paginate(rows, { page, limit });
}

export async function listBrands(q) {
  const { rows } = await q.query('select id, name from brands order by name');
  return rows;
}

export async function listCategories(q) {
  const { rows } = await q.query('select id, name from categories order by name');
  return rows;
}

/** Everything the pricing engine needs for the given products and customer. */
export async function getPricingData(q, { productIds, customerId }) {
  const [products, vat, rules, schemes] = await Promise.all([
    q.query(`${PRODUCT_SELECT} where p.id = any($1::bigint[])`, [productIds]),
    q.query(
      `select rate from tax_rates
       where code = 'VAT' and effective_from <= ${SQL_TODAY} and (effective_to is null or effective_to >= ${SQL_TODAY})
       order by effective_from desc limit 1`,
    ),
    q.query(
      `select id, name, kind, percent, product_id, brand_id, category_id
       from discount_rules
       where is_active and valid_from <= ${SQL_TODAY} and (valid_to is null or valid_to >= ${SQL_TODAY})
         and (kind = 'promotional' or customer_id = $1)`,
      [customerId],
    ),
    q.query(
      `select f.id, f.name, f.product_id, f.buy_qty, f.free_product_id, f.free_qty,
              fp.code as free_product_code, fp.name as free_product_name, fp.unit as free_product_unit
       from free_issue_schemes f join products fp on fp.id = f.free_product_id
       where f.is_active and fp.is_active and f.product_id = any($1::bigint[])
         and f.valid_from <= ${SQL_TODAY} and (f.valid_to is null or f.valid_to >= ${SQL_TODAY})`,
      [productIds],
    ),
  ]);
  return {
    products: new Map(products.rows.map((p) => [p.id, p])),
    vatRate: vat.rows[0]?.rate ?? '0',
    rules: rules.rows,
    schemes: schemes.rows,
  };
}

/** Code, name and unit for the given products (used to label order lines). */
export async function getProductLabels(q, productIds) {
  if (!productIds.length) return new Map();
  const { rows } = await q.query('select id, code, name, unit from products where id = any($1::bigint[])', [productIds]);
  return new Map(rows.map((p) => [p.id, p]));
}
