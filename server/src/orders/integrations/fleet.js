/**
 * READ-ONLY access to vehicles and drivers (Fleet module).
 * Orders must never write to these tables. "Available on a date" means: active,
 * and not already on an open delivery for that date.
 */
import { OPEN_DELIVERY_STATUSES } from '../constants.js';

export async function listVehicles(q, { date, excludeDeliveryId = null }) {
  const { rows } = await q.query(
    `select v.id, v.reg_no, v.vehicle_type,
            not exists (
              select 1 from deliveries d
              where d.vehicle_id = v.id and d.scheduled_date = $1::date
                and d.status = any($2::text[]) and ($3::bigint is null or d.id <> $3)
            ) as is_available
     from vehicles v where v.is_active order by v.reg_no`,
    [date, OPEN_DELIVERY_STATUSES, excludeDeliveryId],
  );
  return rows;
}

export async function listDrivers(q, { date, excludeDeliveryId = null }) {
  const { rows } = await q.query(
    `select dr.id, dr.full_name, dr.license_no, dr.phone,
            not exists (
              select 1 from deliveries d
              where d.driver_id = dr.id and d.scheduled_date = $1::date
                and d.status = any($2::text[]) and ($3::bigint is null or d.id <> $3)
            ) as is_available
     from drivers dr where dr.is_active order by dr.full_name`,
    [date, OPEN_DELIVERY_STATUSES, excludeDeliveryId],
  );
  return rows;
}
