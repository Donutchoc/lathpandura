import { recordAudit } from '../../core/audit.js';
import { SQL_TODAY } from '../../core/config.js';
import { db } from '../../core/db.js';
import { conflict, notFound, validationError } from '../../core/errors.js';
import { notifyUser } from '../../core/notifications/notifications.service.js';
import { nextDocumentNo } from '../../core/numbering.js';
import { DELIVERY_STATUS } from '../constants.js';
import * as fleet from '../integrations/fleet.js';
import * as masterdata from '../integrations/masterdata.js';
import * as repo from './deliveries.repository.js';

const fieldError = (field, message) => validationError([{ in: 'body', field, message }]);

async function assertNotInPast(q, date) {
  const { rows } = await q.query(`select $1::date >= ${SQL_TODAY} as ok`, [date]);
  if (!rows[0].ok) throw fieldError('scheduledDate', 'The delivery date cannot be in the past');
}

/** The vehicle and driver must be active and free on the date. */
async function assertResourcesFree(q, { date, vehicleId, driverId, excludeDeliveryId = null }) {
  const vehicles = await fleet.listVehicles(q, { date, excludeDeliveryId });
  const vehicle = vehicles.find((v) => v.id === vehicleId);
  if (!vehicle) throw fieldError('vehicleId', 'Choose a vehicle from the list');
  if (!vehicle.isAvailable) throw conflict('VEHICLE_BUSY', `Vehicle ${vehicle.regNo} already has a delivery on this date.`);

  const drivers = await fleet.listDrivers(q, { date, excludeDeliveryId });
  const driver = drivers.find((d) => d.id === driverId);
  if (!driver) throw fieldError('driverId', 'Choose a driver from the list');
  if (!driver.isAvailable) throw conflict('DRIVER_BUSY', `${driver.fullName} already has a delivery on this date.`);
}

/** Two people booking the same vehicle at the same moment: the database index decides. */
function translateBookingClash(err) {
  if (err?.code !== '23505') return err;
  const constraint = String(err.constraint ?? err.message ?? '');
  if (constraint.includes('deliveries_vehicle_date_key')) return conflict('VEHICLE_BUSY', 'This vehicle was just booked for the same date. Choose another.');
  if (constraint.includes('deliveries_driver_date_key')) return conflict('DRIVER_BUSY', 'This driver was just booked for the same date. Choose another.');
  return err;
}

export const list = (filters) => repo.list(db, filters);
export const schedulableOrders = (filters) => repo.findSchedulableOrders(db, filters);

export async function resources({ date, excludeDeliveryId }) {
  const vehicles = await fleet.listVehicles(db, { date, excludeDeliveryId });
  const drivers = await fleet.listDrivers(db, { date, excludeDeliveryId });
  return { vehicles, drivers };
}

export async function get(deliveryId) {
  const delivery = await repo.findHeader(db, deliveryId);
  if (!delivery) throw notFound('Delivery');
  const orders = await repo.findOrders(db, deliveryId);
  const items = await repo.findOrderItems(db, orders.map((o) => o.orderId));
  return {
    ...delivery,
    orders: orders.map((order) => ({ ...order, items: items.filter((i) => i.orderId === order.orderId) })),
    permissions: { canReschedule: delivery.status === DELIVERY_STATUS.SCHEDULED },
  };
}

/** Schedules one delivery run for confirmed orders of one route (FR-11). */
export async function create(actor, data) {
  let deliveryId;
  try {
    deliveryId = await db.tx(async (q) => {
      const route = await masterdata.getRoute(q, data.routeId);
      if (!route) throw fieldError('routeId', 'Choose a sales route from the list');
      await assertNotInPast(q, data.scheduledDate);

      // Lock the orders so two schedules cannot take the same order.
      await q.query('select id from sales_orders where id = any($1::bigint[]) order by id for update', [data.orderIds]);
      const orders = await repo.findSchedulableOrders(q, { routeId: data.routeId, orderIds: data.orderIds });
      if (orders.length !== data.orderIds.length) {
        throw conflict('ORDERS_NOT_SCHEDULABLE', 'Some selected orders are not confirmed, are on another route, or are already on a delivery. Refresh the list and try again.');
      }
      await assertResourcesFree(q, { date: data.scheduledDate, vehicleId: data.vehicleId, driverId: data.driverId });

      const deliveryNo = await nextDocumentNo(q, 'DLV');
      const id = await repo.insert(q, { ...data, deliveryNo, salesRepId: route.salesRepId ?? null, userId: actor.id });
      await repo.insertOrders(q, id, data.orderIds);
      await recordAudit(q, {
        actor, action: 'delivery.schedule', entityType: 'delivery', entityId: id, entityLabel: deliveryNo,
        details: { route: route.name, scheduledDate: data.scheduledDate, orders: orders.map((o) => o.orderNo) },
      });
      await notifyUser(q, route.salesRepId, {
        type: 'delivery.scheduled',
        title: `Delivery ${deliveryNo} scheduled`,
        body: `${route.name} on ${data.scheduledDate} - ${orders.length} order(s)`,
        entityType: 'delivery',
        entityId: id,
      });
      return id;
    });
  } catch (err) {
    throw translateBookingClash(err);
  }
  return get(deliveryId);
}

/** Changes date, vehicle or driver. Only while the delivery is still "scheduled". */
export async function reschedule(actor, deliveryId, data) {
  try {
    await db.tx(async (q) => {
      const delivery = await repo.lock(q, deliveryId);
      if (!delivery) throw notFound('Delivery');
      if (delivery.status !== DELIVERY_STATUS.SCHEDULED) {
        throw conflict('DELIVERY_NOT_RESCHEDULABLE', 'Only a delivery that has not been dispatched can be rescheduled.');
      }
      await assertNotInPast(q, data.scheduledDate);
      await assertResourcesFree(q, { date: data.scheduledDate, vehicleId: data.vehicleId, driverId: data.driverId, excludeDeliveryId: deliveryId });
      await repo.reschedule(q, deliveryId, { ...data, userId: actor.id });
      await recordAudit(q, {
        actor, action: 'delivery.reschedule', entityType: 'delivery', entityId: deliveryId, entityLabel: delivery.deliveryNo,
        details: {
          reason: data.reason,
          from: { scheduledDate: delivery.scheduledDate, vehicleId: delivery.vehicleId, driverId: delivery.driverId },
          to: { scheduledDate: data.scheduledDate, vehicleId: data.vehicleId, driverId: data.driverId },
        },
      });
      await notifyUser(q, delivery.salesRepId, {
        type: 'delivery.rescheduled',
        title: `Delivery ${delivery.deliveryNo} rescheduled`,
        body: `New date: ${data.scheduledDate}. ${data.reason}`,
        entityType: 'delivery',
        entityId: deliveryId,
      });
    });
  } catch (err) {
    throw translateBookingClash(err);
  }
  return get(deliveryId);
}
