import Decimal from 'decimal.js';
import { db } from '../../core/db.js';
import { DELIVERY_STATUS, ORDER_STATUS } from '../constants.js';
import * as repo from './reports.repository.js';

const GROUP_TITLES = {
  day: 'Daily sales', week: 'Weekly sales', month: 'Monthly sales', customer: 'Sales by customer',
  route: 'Sales by route', brand: 'Sales by brand', category: 'Sales by category', product: 'Sales by product',
};
const GROUP_COLUMN = {
  day: 'Date', week: 'Week', month: 'Month', customer: 'Customer',
  route: 'Route', brand: 'Brand', category: 'Category', product: 'Product',
};
const ORDER_LABELS = { draft: 'Pending', confirmed: 'Confirmed', cancelled: 'Cancelled', completed: 'Completed' };
const DELIVERY_LABELS = {
  scheduled: 'Scheduled', dispatched: 'Dispatched', in_transit: 'In transit',
  partially_delivered: 'Partially delivered', delivered: 'Delivered', failed: 'Failed',
};

const sumMoney = (rows, key) => rows.reduce((acc, r) => acc.plus(r[key]), new Decimal(0)).toFixed(2);
const sumCount = (rows, key) => rows.reduce((acc, r) => acc + Number(r[key]), 0);
const period = (f) => `${f.from} to ${f.to}`;

/** Every report has the same shape, so screen, CSV and PDF share one path. */
export async function sales(f) {
  const rows = await repo.sales(db, f);
  return {
    title: GROUP_TITLES[f.groupBy],
    subtitle: `Confirmed and completed orders, ${period(f)}`,
    columns: [
      { key: 'label', title: GROUP_COLUMN[f.groupBy], flex: 3 },
      { key: 'orders', title: 'Orders', numeric: true },
      { key: 'quantity', title: 'Quantity', numeric: true },
      { key: 'grossAmount', title: 'Gross (LKR)', numeric: true, money: true, flex: 1.5 },
      { key: 'discountAmount', title: 'Discount (LKR)', numeric: true, money: true, flex: 1.5 },
      { key: 'vatAmount', title: 'VAT (LKR)', numeric: true, money: true, flex: 1.5 },
      { key: 'netAmount', title: 'Net (LKR)', numeric: true, money: true, flex: 1.5 },
    ],
    rows,
    totals: {
      label: 'Total',
      // An order with lines in two groups is counted in both, so no order total for line-level groups.
      orders: ['brand', 'category', 'product'].includes(f.groupBy) ? '' : sumCount(rows, 'orders'),
      quantity: sumCount(rows, 'quantity'),
      grossAmount: sumMoney(rows, 'grossAmount'),
      discountAmount: sumMoney(rows, 'discountAmount'),
      vatAmount: sumMoney(rows, 'vatAmount'),
      netAmount: sumMoney(rows, 'netAmount'),
    },
  };
}

export async function orderStatus(f) {
  const found = new Map((await repo.orderStatus(db, f)).map((r) => [r.status, r]));
  const rows = Object.values(ORDER_STATUS).map((status) => ({
    status,
    label: ORDER_LABELS[status],
    orders: found.get(status)?.orders ?? 0,
    netAmount: found.get(status)?.netAmount ?? '0.00',
  }));
  return {
    title: 'Order status report',
    subtitle: `Orders created ${period(f)}`,
    columns: [
      { key: 'label', title: 'Status', flex: 3 },
      { key: 'orders', title: 'Orders', numeric: true },
      { key: 'netAmount', title: 'Net value (LKR)', numeric: true, money: true, flex: 2 },
    ],
    rows,
    totals: { label: 'Total', orders: sumCount(rows, 'orders'), netAmount: sumMoney(rows, 'netAmount') },
  };
}

export async function deliveryStatus(f) {
  const found = new Map((await repo.deliveryStatus(db, f)).map((r) => [r.status, r]));
  const rows = Object.values(DELIVERY_STATUS).map((status) => ({
    status,
    label: DELIVERY_LABELS[status],
    deliveries: found.get(status)?.deliveries ?? 0,
    orders: found.get(status)?.orders ?? 0,
  }));
  return {
    title: 'Delivery status report',
    subtitle: `Deliveries scheduled ${period(f)}`,
    columns: [
      { key: 'label', title: 'Status', flex: 3 },
      { key: 'deliveries', title: 'Deliveries', numeric: true },
      { key: 'orders', title: 'Orders', numeric: true },
    ],
    rows,
    totals: { label: 'Total', deliveries: sumCount(rows, 'deliveries'), orders: sumCount(rows, 'orders') },
  };
}
