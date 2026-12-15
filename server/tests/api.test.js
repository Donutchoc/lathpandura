/**
 * End-to-end API tests. They run the real Express app against an in-memory
 * PostgreSQL built from the SQL files in /database, in the order a full
 * business day would happen: customer -> order -> confirm -> warehouse ->
 * invoice -> delivery -> adjustment -> reports.
 */
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { db } from '../src/core/db.js';
import { requestAdjustment, setDeliveryStatus, setFinanceStatus, setWarehouseStatus } from '../src/dev/simulators.js';
import { createTestDb } from './helpers/testDb.js';

let app;
let token; // Order Manager
let repToken; // Sales Representative
const ids = {}; // things created along the way

const api = (method, url, auth = token) => {
  const req = request(app)[method](`/api/v1${url}`);
  return auth ? req.set('Authorization', `Bearer ${auth}`) : req;
};
const login = (identifier, password) => request(app).post('/api/v1/auth/login').send({ identifier, password });
const productId = async (code) => (await db.query('select id from products where code = $1', [code])).rows[0].id;
const stockOf = async (code) =>
  (await db.query('select s.on_hand, s.reserved from stock s join products p on p.id = s.product_id where p.code = $1', [code])).rows[0];
const futureDate = (days) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

beforeAll(async () => {
  await createTestDb();
  app = await createApp();
  token = (await login('order', 'Order@2026')).body.accessToken;
  repToken = (await login('salesrep', 'Sales@2026')).body.accessToken;
  for (const code of ['FER-001', 'FER-003', 'FER-004', 'SED-001', 'TOL-001']) ids[code] = await productId(code);
  const customers = await db.query("select id, code from customers where code in ('CUS-00001', 'CUS-00003', 'CUS-00008')");
  for (const c of customers.rows) ids[c.code] = c.id;
});

afterAll(() => db.close());

describe('FR-01 authentication and access control', () => {
  it('health check reports the database', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.database).toBe('connected');
  });

  it('rejects a wrong password and an unknown user with the same message', async () => {
    const wrong = await login('order', 'nope-nope-1');
    const unknown = await login('nobody', 'nope-nope-1');
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error.message).toBe(unknown.body.error.message);
  });

  it('signs in by username or email and never returns the password hash', async () => {
    const res = await login('ORDER@idms.com', 'Order@2026');
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ username: 'order', role: 'order_manager' });
    expect(JSON.stringify(res.body)).not.toContain('scrypt');
    const cookie = res.headers['set-cookie'][0];
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
  });

  it('refreshes the session with the cookie and rotates the token', async () => {
    const first = await login('order', 'Order@2026');
    const cookie = first.headers['set-cookie'][0].split(';')[0];
    const refreshed = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie);
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.accessToken).toBeTruthy();
    expect(refreshed.headers['set-cookie'][0].split(';')[0]).not.toBe(cookie);
    expect((await request(app).post('/api/v1/auth/refresh')).status).toBe(401);
  });

  it('logout ends the session', async () => {
    const first = await login('order', 'Order@2026');
    const cookie = first.headers['set-cookie'][0].split(';')[0];
    expect((await request(app).post('/api/v1/auth/logout').set('Cookie', cookie)).status).toBe(204);
    await db.query("update refresh_tokens set revoked_at = now() - interval '5 minutes' where revoked_at is not null");
    expect((await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie)).status).toBe(401);
  });

  it('blocks requests without a token, with a bad token, and from another role', async () => {
    expect((await api('get', '/customers', null)).status).toBe(401);
    expect((await api('get', '/customers', 'not-a-token')).status).toBe(401);
    expect((await api('get', '/customers', repToken)).status).toBe(403);
    expect((await api('post', '/orders', repToken).send({})).status).toBe(403);
  });

  it('does not expose the development simulator', async () => {
    expect((await api('post', '/dev/simulate/warehouse').send({ orderNo: 'SO-2026-000001', status: 'packed' })).status).toBe(404);
    expect((await api('get', '/dev/simulate/state')).status).toBe(404);
    expect((await request(app).get('/api/v1/health')).body.devSimulator).toBe(false);
  });

  it('lets a user update the profile and change the password', async () => {
    const profile = await api('patch', '/me').send({ fullName: 'Nimal K. Perera', email: 'order@idms.com', phone: '0771234567' });
    expect(profile.body.user.fullName).toBe('Nimal K. Perera');
    expect((await api('patch', '/me').send({ fullName: 'X Y', email: 'sales@idms.com' })).status).toBe(409);

    const weak = await api('post', '/me/change-password').send({ currentPassword: 'Order@2026', newPassword: 'short' });
    expect(weak.status).toBe(400);
    const wrong = await api('post', '/me/change-password').send({ currentPassword: 'wrong-one-1', newPassword: 'NewPass@2027' });
    expect(wrong.status).toBe(400);
    const ok = await api('post', '/me/change-password').send({ currentPassword: 'Order@2026', newPassword: 'NewPass@2027' });
    expect(ok.status).toBe(200);
    expect((await login('order', 'Order@2026')).status).toBe(401);
    expect((await login('order', 'NewPass@2027')).status).toBe(200);
  });
});

describe('FR-02 / FR-03 customers, areas and routes', () => {
  it('lists, searches and filters customers', async () => {
    const all = await api('get', '/customers');
    expect(all.body.meta.total).toBe(8);
    expect((await api('get', '/customers?search=perera')).body.data[0].code).toBe('CUS-00001');
    expect((await api('get', '/customers?channelCode=WHOLESALE')).body.meta.total).toBe(2);
    expect((await api('get', '/customers?isActive=false')).body.data.map((c) => c.code)).toEqual(['CUS-00008']);
    const route = (await api('get', '/routes')).body.data.find((r) => r.code === 'RT-KUR-01');
    expect((await api('get', `/customers?routeId=${route.id}`)).body.meta.total).toBe(3);
    expect((await api('get', '/customers?nonsense=1')).status).toBe(400);
  });

  it('shows areas, routes of an area and sales rep assignments', async () => {
    const areas = (await api('get', '/areas')).body.data;
    expect(areas).toHaveLength(3);
    const routes = (await api('get', `/areas/${areas[0].id}/routes`)).body.data;
    expect(routes.every((r) => r.areaId === areas[0].id)).toBe(true);
    expect((await api('get', '/routes/assignments')).body.data).toHaveLength(5);
    ids.area = areas.find((a) => a.code === 'AR-KUR');
    ids.kurRoute = (await api('get', `/areas/${ids.area.id}/routes`)).body.data[0];
    ids.otherRoute = (await api('get', '/routes')).body.data.find((r) => r.areaId !== ids.area.id);
  });

  it('has no way to create, change or delete areas and routes', async () => {
    expect((await api('post', '/areas').send({ name: 'New' })).status).toBe(404);
    expect((await api('patch', `/areas/${ids.area.id}`).send({ name: 'New' })).status).toBe(404);
    expect((await api('delete', `/routes/${ids.kurRoute.id}`)).status).toBe(404);
    expect((await api('post', '/catalog/products').send({ name: 'New' })).status).toBe(404);
  });

  it('registers a customer and gives it the next code', async () => {
    const body = { shopName: 'Test Agro Shop', contactNo: '0371234567', address: '1 Test Road, Kurunegala', channelCode: 'RETAIL', typeCode: 'CASH', areaId: ids.area.id, routeId: ids.kurRoute.id };
    const bad = await api('post', '/customers').send({ ...body, routeId: ids.otherRoute.id });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details[0].field).toBe('routeId');
    expect((await api('post', '/customers').send({ ...body, contactNo: 'abc' })).status).toBe(400);
    expect((await api('post', '/customers').send({ ...body, code: 'CUS-99999' })).status).toBe(400);

    const res = await api('post', '/customers').send(body);
    expect(res.status).toBe(201);
    expect(res.body.customer.code).toBe('CUS-00009');
    ids.newCustomer = res.body.customer.id;
  });

  it('updates and deactivates a customer', async () => {
    const body = { shopName: 'Test Agro Shop 2', contactNo: '0371234567', address: '1 Test Road, Kurunegala', channelCode: 'WHOLESALE', typeCode: 'CASH', areaId: ids.area.id, routeId: ids.kurRoute.id };
    expect((await api('patch', `/customers/${ids.newCustomer}`).send(body)).body.customer.channelName).toBe('Wholesale');
    const off = await api('patch', `/customers/${ids.newCustomer}/status`).send({ isActive: false });
    expect(off.body.customer.isActive).toBe(false);
    expect((await api('get', '/customers/999999')).status).toBe(404);
  });
});

describe('FR-05 product search', () => {
  it('searches by name and code and filters by brand and category together', async () => {
    expect((await api('get', '/catalog/products?search=urea')).body.data[0].code).toBe('FER-001');
    expect((await api('get', '/catalog/products?search=TOL-00')).body.meta.total).toBe(4);
    const brands = (await api('get', '/catalog/brands')).body.data;
    const categories = (await api('get', '/catalog/categories')).body.data;
    const brand = brands.find((b) => b.name === 'GreenGrow');
    const category = categories.find((c) => c.name === 'Fertilizer');
    const both = (await api('get', `/catalog/products?brandId=${brand.id}&categoryId=${category.id}`)).body.data;
    expect(both.map((p) => p.code)).toEqual(['FER-002', 'FER-001']);
    expect(both[0]).toMatchObject({ sellingPrice: '7200.00', availableQty: 150 });
    expect((await api('get', '/catalog/products?search=100%25')).body.meta.total).toBe(0);
  });
});

describe('FR-04 / FR-06 / FR-07 pricing, stock check and draft orders', () => {
  it('calculates price, both discounts and VAT on the server', async () => {
    const res = await api('post', '/orders/preview').send({ customerId: ids['CUS-00001'], items: [{ productId: ids['FER-001'], quantity: 2 }] });
    expect(res.status).toBe(200);
    expect(res.body.lines[0]).toMatchObject({ unitPrice: '9500.00', promoDiscountPct: '5.00', customerDiscountPct: '3.00', vatRate: '18.00', lineNet: '20660.03' });
    expect(res.body.totals).toEqual({ grossTotal: '19000.00', discountTotal: '1491.50', vatTotal: '3151.53', netTotal: '20660.03' });
  });

  it('ignores any price sent by the browser', async () => {
    const res = await api('post', '/orders/preview').send({ customerId: ids['CUS-00001'], items: [{ productId: ids['FER-001'], quantity: 2, unitPrice: 1 }] });
    expect(res.status).toBe(400);
  });

  it('adds free-issue lines and warns about short stock', async () => {
    const res = await api('post', '/orders/preview').send({
      customerId: ids['CUS-00003'],
      items: [{ productId: ids['FER-003'], quantity: 20 }, { productId: ids['FER-004'], quantity: 10 }],
    });
    const free = res.body.lines.find((l) => l.isFreeIssue);
    expect(free).toMatchObject({ productId: ids['FER-003'], quantity: 2, lineNet: '0.00' });
    expect(res.body.stockWarnings).toEqual([expect.objectContaining({ productId: ids['FER-004'], requestedQty: 10, availableQty: 5 })]);
  });

  it('refuses an order for a deactivated customer', async () => {
    const res = await api('post', '/orders').send({ customerId: ids['CUS-00008'], items: [{ productId: ids['FER-001'], quantity: 1 }] });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('CUSTOMER_INACTIVE');
  });

  it('saves a draft with the customer route, and edits it', async () => {
    const created = await api('post', '/orders').send({
      customerId: ids['CUS-00001'],
      items: [{ productId: ids['FER-001'], quantity: 2 }, { productId: ids['FER-003'], quantity: 10 }],
      notes: 'First order',
    });
    expect(created.status).toBe(201);
    const order = created.body.order;
    expect(order).toMatchObject({ orderNo: expect.stringMatching(/^SO-\d{4}-000001$/), status: 'draft', routeName: 'Kurunegala Town', version: 1 });
    expect(order.items).toHaveLength(3);
    expect(order.permissions).toMatchObject({ canEdit: true, canConfirm: true, canCancel: true, canInvoice: false });
    ids.order1 = order.id;

    const stale = await api('put', `/orders/${order.id}`).send({ customerId: ids['CUS-00001'], items: [{ productId: ids['FER-001'], quantity: 3 }], version: 99 });
    expect(stale.status).toBe(409);
    expect(stale.body.error.code).toBe('STALE_VERSION');

    const updated = await api('put', `/orders/${order.id}`).send({ customerId: ids['CUS-00001'], items: [{ productId: ids['FER-001'], quantity: 3 }, { productId: ids['TOL-001'], quantity: 1 }], version: 1 });
    expect(updated.status).toBe(200);
    expect(updated.body.order.version).toBe(2);
    expect(updated.body.order.items.map((i) => i.quantity)).toEqual([3, 1]);
  });

  it('rejects the same product twice and a zero quantity', async () => {
    const twice = await api('post', '/orders').send({ customerId: ids['CUS-00001'], items: [{ productId: ids['FER-001'], quantity: 1 }, { productId: ids['FER-001'], quantity: 2 }] });
    expect(twice.status).toBe(400);
    const zero = await api('post', '/orders').send({ customerId: ids['CUS-00001'], items: [{ productId: ids['FER-001'], quantity: 0 }] });
    expect(zero.status).toBe(400);
  });
});

describe('FR-08 confirm and cancel', () => {
  it('does not confirm when stock is short, and reserves nothing', async () => {
    const draft = await api('post', '/orders').send({ customerId: ids['CUS-00003'], items: [{ productId: ids['FER-004'], quantity: 10 }, { productId: ids['FER-001'], quantity: 1 }] });
    ids.shortOrder = draft.body.order.id;
    expect(draft.body.order.permissions.canConfirm).toBe(false);
    const res = await api('post', `/orders/${ids.shortOrder}/confirm`).send({ version: 1 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(res.body.error.details[0]).toMatchObject({ requestedQty: 10, availableQty: 5, productName: 'Liquid Fertilizer 1L' });
    expect((await stockOf('FER-001')).reserved).toBe(0);
    expect((await api('get', `/orders/${ids.shortOrder}`)).body.order.status).toBe('draft');
  });

  it('confirms a valid order: freezes prices, reserves stock, notifies', async () => {
    const res = await api('post', `/orders/${ids.order1}/confirm`).send({ version: 2 });
    expect(res.status).toBe(200);
    expect(res.body.order).toMatchObject({ status: 'confirmed', warehouseStatus: 'pending', version: 3 });
    expect(res.body.order.permissions).toMatchObject({ canEdit: false, canConfirm: false, canCancel: true });
    expect((await stockOf('FER-001')).reserved).toBe(3);
    expect((await stockOf('TOL-001')).reserved).toBe(1);

    const repNotes = (await api('get', '/notifications', repToken)).body.data;
    expect(repNotes[0]).toMatchObject({ type: 'order.confirmed', entityType: 'sales_order' });
    const warehouse = await db.query("select count(*) as n from notifications n join users u on u.id = n.recipient_user_id where u.role_key = 'warehouse_manager'");
    expect(warehouse.rows[0].n).toBe(1);
  });

  it('cannot edit or confirm an order twice', async () => {
    expect((await api('post', `/orders/${ids.order1}/confirm`).send({ version: 3 })).status).toBe(409);
    const edit = await api('put', `/orders/${ids.order1}`).send({ customerId: ids['CUS-00001'], items: [{ productId: ids['FER-001'], quantity: 1 }], version: 3 });
    expect(edit.body.error.code).toBe('ORDER_NOT_EDITABLE');
  });

  it('keeps old prices after the price list changes', async () => {
    await db.query("update product_prices set selling_price = 99999 where product_id = $1", [ids['FER-001']]);
    const order = (await api('get', `/orders/${ids.order1}`)).body.order;
    expect(order.items[0].unitPrice).toBe('9500.00');
    await db.query("update product_prices set selling_price = 9500 where product_id = $1", [ids['FER-001']]);
  });

  it('cancel needs a reason, releases reserved stock and keeps history', async () => {
    const draft = await api('post', '/orders').send({ customerId: ids['CUS-00003'], items: [{ productId: ids['SED-001'], quantity: 4 }] });
    const id = draft.body.order.id;
    await api('post', `/orders/${id}/confirm`).send({ version: 1 });
    expect((await stockOf('SED-001')).reserved).toBe(4);

    expect((await api('post', `/orders/${id}/cancel`).send({})).status).toBe(400);
    const res = await api('post', `/orders/${id}/cancel`).send({ reason: 'Customer changed mind' });
    expect(res.body.order).toMatchObject({ status: 'cancelled', cancelReason: 'Customer changed mind' });
    expect((await stockOf('SED-001')).reserved).toBe(0);
    expect((await api('post', `/orders/${id}/cancel`).send({ reason: 'again please' })).status).toBe(409);

    const history = (await api('get', `/orders/${id}/history`)).body.data;
    expect(history.map((h) => h.toStatus)).toEqual(['draft', 'confirmed', 'cancelled']);
  });

  it('a draft can be discarded with a reason', async () => {
    const res = await api('post', `/orders/${ids.shortOrder}/cancel`).send({ reason: 'Not needed' });
    expect(res.body.order.status).toBe('cancelled');
  });
});

describe('FR-09 warehouse monitoring and FR-10 invoices', () => {
  it('cannot invoice before Warehouse packs the order', async () => {
    const res = await api('post', `/invoices/from-order/${ids.order1}`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ORDER_NOT_INVOICEABLE');
  });

  it('shows warehouse progress, and blocks cancel once picking starts', async () => {
    const orderNo = (await api('get', `/orders/${ids.order1}`)).body.order.orderNo;
    ids.order1No = orderNo;
    await setWarehouseStatus({ orderNo, status: 'picking' });
    const order = (await api('get', `/orders/${ids.order1}`)).body.order;
    expect(order.warehouseStatus).toBe('picking');
    expect(order.permissions.canCancel).toBe(false);
    expect((await api('post', `/orders/${ids.order1}/cancel`).send({ reason: 'Too late now' })).status).toBe(409);
    // there is no API to change the warehouse status
    expect((await api('patch', `/orders/${ids.order1}`).send({ warehouseStatus: 'packed' })).status).toBe(404);
  });

  it('generates one invoice from the issued quantities', async () => {
    await setWarehouseStatus({ orderNo: ids.order1No, status: 'packed', short: true });
    expect((await api('get', '/orders?invoiceable=true')).body.data.map((o) => o.id)).toEqual([ids.order1]);

    const res = await api('post', `/invoices/from-order/${ids.order1}`);
    expect(res.status).toBe(201);
    const invoice = res.body.invoice;
    expect(invoice.invoiceNo).toMatch(/^INV-\d{4}-000001$/);
    // FER-001: 3 ordered, 2 issued (short) -> same as the 2-unit price test
    expect(invoice.items[0]).toMatchObject({ quantity: 2, orderedQty: 3, lineNet: '20660.03' });
    // TOL-001 12500 - 10% promo = 11250 - 3% = 10912.50 + 18% VAT 1964.25 = 12876.75
    expect(invoice.items[1].lineNet).toBe('12876.75');
    expect(invoice.netTotal).toBe('33536.78');
    expect(invoice).toMatchObject({ revision: 1, verificationStatus: 'pending', paymentStatus: 'unpaid' });
    ids.invoice1 = invoice.id;
    ids.invoice1No = invoice.invoiceNo;

    const again = await api('post', `/invoices/from-order/${ids.order1}`);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('ALREADY_INVOICED');
  });

  it('searches invoices and shows Finance statuses read-only', async () => {
    await setFinanceStatus({ invoiceNo: ids.invoice1No, status: 'verified' });
    const list = await api('get', '/invoices?search=perera&verificationStatus=verified');
    expect(list.body.data).toHaveLength(1);
    expect((await api('patch', `/invoices/${ids.invoice1}`).send({ paymentStatus: 'paid' })).status).toBe(404);
  });

  it('downloads the invoice as a PDF', async () => {
    const res = await api('get', `/invoices/${ids.invoice1}/pdf`).buffer(true).parse((r, cb) => {
      const chunks = [];
      r.on('data', (c) => chunks.push(c));
      r.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.body.subarray(0, 5).toString()).toBe('%PDF-');
    expect(res.body.length).toBeGreaterThan(1500);
  });
});

describe('FR-11 / FR-12 delivery scheduling and monitoring', () => {
  const date = futureDate(3);

  it('lists confirmed orders by route and the available vehicles and drivers', async () => {
    const orders = (await api('get', '/deliveries/schedulable-orders')).body.data;
    expect(orders.map((o) => o.id)).toEqual([ids.order1]);
    ids.routeId = orders[0].routeId;
    const res = (await api('get', `/deliveries/resources?date=${date}`)).body;
    expect(res.vehicles).toHaveLength(3);
    expect(res.drivers.every((d) => d.isAvailable)).toBe(true);
    ids.vehicles = res.vehicles;
    ids.drivers = res.drivers;
  });

  it('schedules a delivery and takes the sales rep from the route assignment', async () => {
    const past = await api('post', '/deliveries').send({ routeId: ids.routeId, scheduledDate: '2020-01-01', vehicleId: ids.vehicles[0].id, driverId: ids.drivers[0].id, orderIds: [ids.order1] });
    expect(past.status).toBe(400);

    const res = await api('post', '/deliveries').send({ routeId: ids.routeId, scheduledDate: date, vehicleId: ids.vehicles[0].id, driverId: ids.drivers[0].id, orderIds: [ids.order1] });
    expect(res.status).toBe(201);
    expect(res.body.delivery).toMatchObject({ deliveryNo: expect.stringMatching(/^DLV-\d{4}-000001$/), status: 'scheduled', salesRepName: 'Kasun Silva', scheduledDate: date });
    expect(res.body.delivery.orders[0].items[0]).toMatchObject({ dueQty: 2, deliveredQty: 0, remainingQty: 2 });
    ids.delivery1 = res.body.delivery.id;
    ids.delivery1No = res.body.delivery.deliveryNo;
  });

  it('cannot put the same order, vehicle or driver on two deliveries', async () => {
    const sameOrder = await api('post', '/deliveries').send({ routeId: ids.routeId, scheduledDate: date, vehicleId: ids.vehicles[1].id, driverId: ids.drivers[1].id, orderIds: [ids.order1] });
    expect(sameOrder.body.error.code).toBe('ORDERS_NOT_SCHEDULABLE');

    const draft = await api('post', '/orders').send({ customerId: ids['CUS-00001'], items: [{ productId: ids['FER-003'], quantity: 5 }] });
    ids.order2 = draft.body.order.id;
    await api('post', `/orders/${ids.order2}/confirm`).send({ version: 1 });

    const busyVehicle = await api('post', '/deliveries').send({ routeId: ids.routeId, scheduledDate: date, vehicleId: ids.vehicles[0].id, driverId: ids.drivers[1].id, orderIds: [ids.order2] });
    expect(busyVehicle.body.error.code).toBe('VEHICLE_BUSY');
    const busyDriver = await api('post', '/deliveries').send({ routeId: ids.routeId, scheduledDate: date, vehicleId: ids.vehicles[1].id, driverId: ids.drivers[0].id, orderIds: [ids.order2] });
    expect(busyDriver.body.error.code).toBe('DRIVER_BUSY');
    expect((await api('get', `/deliveries/resources?date=${date}`)).body.vehicles[0].isAvailable).toBe(false);

    // an order on an open delivery cannot be cancelled
    const second = await api('post', '/deliveries').send({ routeId: ids.routeId, scheduledDate: date, vehicleId: ids.vehicles[1].id, driverId: ids.drivers[1].id, orderIds: [ids.order2] });
    expect(second.status).toBe(201);
    ids.delivery2No = second.body.delivery.deliveryNo;
    expect((await api('post', `/orders/${ids.order2}/cancel`).send({ reason: 'Try to cancel' })).status).toBe(409);
  });

  it('reschedules while scheduled, but not after dispatch', async () => {
    const newDate = futureDate(5);
    const res = await api('patch', `/deliveries/${ids.delivery1}/reschedule`).send({ scheduledDate: newDate, vehicleId: ids.vehicles[2].id, driverId: ids.drivers[2].id, reason: 'Vehicle service' });
    expect(res.status).toBe(200);
    expect(res.body.delivery).toMatchObject({ scheduledDate: newDate, vehicleRegNo: ids.vehicles[2].regNo });

    await setDeliveryStatus({ deliveryNo: ids.delivery1No, status: 'dispatched' });
    const late = await api('patch', `/deliveries/${ids.delivery1}/reschedule`).send({ scheduledDate: newDate, vehicleId: ids.vehicles[2].id, driverId: ids.drivers[2].id, reason: 'Too late' });
    expect(late.body.error.code).toBe('DELIVERY_NOT_RESCHEDULABLE');
  });

  it('has no way to change a delivery status from the web', async () => {
    expect((await api('patch', `/deliveries/${ids.delivery1}`).send({ status: 'delivered' })).status).toBe(404);
    expect((await api('post', `/deliveries/${ids.delivery1}/confirm`).send({})).status).toBe(404);
  });

  it('shows delivered and remaining quantities after a partial delivery', async () => {
    await setDeliveryStatus({ deliveryNo: ids.delivery1No, status: 'partially_delivered' });
    const delivery = (await api('get', `/deliveries/${ids.delivery1}`)).body.delivery;
    expect(delivery.status).toBe('partially_delivered');
    expect(delivery.orders[0].deliveryStatus).toBe('partially_delivered');
    expect(delivery.orders[0].items[0]).toMatchObject({ dueQty: 2, deliveredQty: 1, remainingQty: 1 });
    expect((await api('get', `/orders/${ids.order1}`)).body.order.status).toBe('confirmed');
    expect((await api('get', '/deliveries?status=partially_delivered')).body.meta.total).toBe(1);
  });
});

describe('FR-13 invoice adjustments', () => {
  it('lists a request from the sales rep with original and requested quantities', async () => {
    await requestAdjustment({ invoiceNo: ids.invoice1No });
    const list = (await api('get', '/invoice-adjustments?status=pending')).body.data;
    expect(list).toHaveLength(1);
    ids.adjustment1 = list[0].id;
    const adj = (await api('get', `/invoice-adjustments/${ids.adjustment1}`)).body.adjustment;
    expect(adj.items[0]).toMatchObject({ originalQty: 2, requestedQty: 1, originalLineNet: '20660.03', requestedLineNet: '10330.02', difference: '-10330.01' });
    expect(adj).toMatchObject({ currentNetTotal: '33536.78', revisedNetTotal: '23206.77', needsMoreStock: false });
    await expect(requestAdjustment({ invoiceNo: ids.invoice1No })).rejects.toMatchObject({ code: 'REQUEST_PENDING' });
  });

  it('approval recalculates the invoice, raises the revision and completes the order', async () => {
    const res = await api('post', `/invoice-adjustments/${ids.adjustment1}/approve`);
    expect(res.status).toBe(200);
    expect(res.body.adjustment).toMatchObject({ status: 'approved', oldNetTotal: '33536.78', newNetTotal: '23206.77', decidedByName: 'Nimal K. Perera' });

    const invoice = (await api('get', `/invoices/${ids.invoice1}`)).body.invoice;
    expect(invoice).toMatchObject({ revision: 2, netTotal: '23206.77' });
    expect(invoice.items[0].quantity).toBe(1);
    expect(invoice.adjustments).toHaveLength(1);

    const order = (await api('get', `/orders/${ids.order1}`)).body.order;
    expect(order.status).toBe('completed');
    expect((await api('get', '/orders?status=completed')).body.meta.total).toBe(1);

    const again = await api('post', `/invoice-adjustments/${ids.adjustment1}/approve`);
    expect(again.body.error.code).toBe('ALREADY_DECIDED');
  });

  it('rejection needs a reason; an increase notifies Warehouse on approval', async () => {
    await requestAdjustment({ invoiceNo: ids.invoice1No, increase: true });
    const pending = (await api('get', '/invoice-adjustments?status=pending')).body.data[0];
    expect((await api('post', `/invoice-adjustments/${pending.id}/reject`).send({})).status).toBe(400);
    const rejected = await api('post', `/invoice-adjustments/${pending.id}/reject`).send({ reason: 'No stock available' });
    expect(rejected.body.adjustment).toMatchObject({ status: 'rejected', rejectionReason: 'No stock available' });
    expect((await api('get', `/invoices/${ids.invoice1}`)).body.invoice.revision).toBe(2);

    await requestAdjustment({ invoiceNo: ids.invoice1No, increase: true });
    const next = (await api('get', '/invoice-adjustments?status=pending')).body.data[0];
    expect((await api('get', `/invoice-adjustments/${next.id}`)).body.adjustment.needsMoreStock).toBe(true);
    await api('post', `/invoice-adjustments/${next.id}/approve`);
    const note = await db.query("select count(*) as n from notifications where type = 'stock.additional_required'");
    expect(note.rows[0].n).toBe(1);
    expect((await api('get', '/invoice-adjustments')).body.meta.total).toBe(3);
  });
});

describe('FR-14 notifications', () => {
  it('shows the Order Manager warehouse, delivery and adjustment updates', async () => {
    const list = (await api('get', '/notifications?limit=50')).body.data;
    const types = new Set(list.map((n) => n.type));
    expect([...types].sort()).toEqual(['adjustment.requested', 'delivery.status', 'warehouse.status']);
    const count = (await api('get', '/notifications/unread-count')).body.count;
    expect(count).toBe(list.length);

    expect((await api('patch', `/notifications/${list[0].id}/read`)).status).toBe(204);
    expect((await api('get', '/notifications/unread-count')).body.count).toBe(count - 1);
    // a user cannot mark another user's notification
    expect((await api('patch', `/notifications/${list[1].id}/read`, repToken)).status).toBe(404);
    expect((await api('patch', '/notifications/read-all')).status).toBe(204);
    expect((await api('get', '/notifications?unread=true')).body.meta.total).toBe(0);
  });

  it('told the sales rep about the decision on the adjustment', async () => {
    const types = (await api('get', '/notifications?limit=50', repToken)).body.data.map((n) => n.type);
    expect(types).toEqual(expect.arrayContaining(['order.confirmed', 'delivery.scheduled', 'delivery.rescheduled', 'adjustment.approved', 'adjustment.rejected']));
  });
});

describe('FR-15 dashboard and reports', () => {
  it('dashboard counts match the lists', async () => {
    const d = (await api('get', '/dashboard/summary')).body;
    expect(d.orderCounts).toEqual({ draft: 0, confirmed: 1, cancelled: 2, completed: 1 });
    expect(d).toMatchObject({ pendingDeliveries: 1, pendingAdjustments: 0, awaitingInvoice: 0 });
    expect(d.salesTrend).toHaveLength(14);
    expect(d.sales.monthOrders).toBe(2);
    expect(d.recentOrders.length).toBeGreaterThan(0);
  });

  it('sales reports group by every dimension', async () => {
    const from = futureDate(-5);
    const to = futureDate(1);
    for (const groupBy of ['day', 'week', 'month', 'customer', 'route', 'brand', 'category', 'product']) {
      const res = await api('get', `/reports/sales?groupBy=${groupBy}&from=${from}&to=${to}`);
      expect(res.status, groupBy).toBe(200);
      expect(res.body.rows.length, groupBy).toBeGreaterThan(0);
      // order1 (FER-001 x3, TOL-001 x1) + order2 (FER-003 x5)
      expect(res.body.totals.quantity, groupBy).toBe(9);
    }
    const byBrand = (await api('get', `/reports/sales?groupBy=brand&from=${from}&to=${to}`)).body;
    expect(byBrand.rows.map((r) => r.label)).toEqual(['GreenGrow', 'FarmTech', 'HarvestPro']);
    const filtered = (await api('get', `/reports/sales?groupBy=product&from=${from}&to=${to}&brandId=${(await db.query("select id from brands where name = 'FarmTech'")).rows[0].id}`)).body;
    expect(filtered.rows).toHaveLength(1);
  });

  it('exports CSV and PDF, and needs a valid date range', async () => {
    const from = futureDate(-5);
    const to = futureDate(1);
    const csv = await api('get', `/reports/sales?groupBy=customer&from=${from}&to=${to}&format=csv`);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.headers['content-disposition']).toContain('.csv');
    expect(csv.text).toContain('Customer,Orders,Quantity');
    expect(csv.text).toContain('CUS-00001 - Perera Agro Stores');
    const pdf = await api('get', `/reports/order-status?from=${from}&to=${to}&format=pdf`);
    expect(pdf.headers['content-type']).toBe('application/pdf');

    expect((await api('get', '/reports/sales')).status).toBe(400);
    expect((await api('get', `/reports/sales?from=${to}&to=${from}`)).status).toBe(400);
    expect((await api('get', '/reports/sales?from=2020-01-01&to=2026-01-01')).status).toBe(400);
  });

  it('order status and delivery status reports', async () => {
    const range = `from=${futureDate(-5)}&to=${futureDate(10)}`;
    const orders = (await api('get', `/reports/order-status?${range}`)).body;
    expect(orders.rows.map((r) => [r.label, r.orders])).toEqual([['Pending', 0], ['Confirmed', 1], ['Cancelled', 2], ['Completed', 1]]);
    const deliveries = (await api('get', `/reports/delivery-status?${range}`)).body;
    expect(deliveries.totals).toMatchObject({ deliveries: 2, orders: 2 });
  });
});

describe('FR-16 audit trail', () => {
  it('records who did what, with the record it belongs to', async () => {
    const all = (await api('get', '/audit-logs?limit=100')).body;
    const actions = new Set(all.data.map((l) => l.action));
    for (const action of ['customer.create', 'customer.update', 'customer.deactivate', 'order.create', 'order.update', 'order.confirm', 'order.cancel', 'invoice.generate', 'delivery.schedule', 'delivery.reschedule', 'adjustment.approve', 'adjustment.reject', 'profile.change_password']) {
      expect(actions.has(action), action).toBe(true);
    }
    const confirm = all.data.find((l) => l.action === 'order.confirm');
    expect(confirm).toMatchObject({ entityType: 'sales_order', entityLabel: expect.stringMatching(/^SO-/) });
    expect(confirm.actorName).toContain('Perera');
    expect((await api('get', '/audit-logs?entityType=invoice')).body.data.every((l) => l.entityType === 'invoice')).toBe(true);
    expect((await api('get', '/audit-logs?search=SO-')).body.meta.total).toBeGreaterThan(0);
  });

  it('cannot be changed or deleted, by the API or in the database', async () => {
    expect((await api('delete', '/audit-logs/1')).status).toBe(404);
    expect((await api('patch', '/audit-logs/1').send({ action: 'x' })).status).toBe(404);
    await expect(db.query("update audit_logs set action = 'changed'")).rejects.toThrow(/append-only/);
    await expect(db.query('delete from audit_logs')).rejects.toThrow(/append-only/);
    await expect(db.query('truncate audit_logs')).rejects.toThrow(/append-only/);
  });
});

describe('error handling', () => {
  it('uses one error shape and hides internals', async () => {
    const res = await api('get', '/orders/abc');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({ code: 'VALIDATION_ERROR' });
    const missing = await api('get', '/nothing-here');
    expect(missing.body.error.code).toBe('NOT_FOUND');
    const badJson = await request(app).post('/api/v1/auth/login').set('Content-Type', 'application/json').send('{bad');
    expect(badJson.status).toBe(400);
    expect(JSON.stringify(badJson.body)).not.toMatch(/stack|at .*\.js/);
  });
});
