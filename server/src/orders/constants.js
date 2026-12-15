/** Every status value used by the Orders module lives here. */

export const ORDER_STATUS = Object.freeze({
  DRAFT: 'draft', // shown to users as "Pending"
  CONFIRMED: 'confirmed',
  CANCELLED: 'cancelled',
  COMPLETED: 'completed',
});

// Written by the Warehouse module only.
export const WAREHOUSE_STATUS = Object.freeze({
  PENDING: 'pending',
  PICKING: 'picking',
  PACKING: 'packing',
  PACKED: 'packed',
  DISPATCHED: 'dispatched',
});
export const WAREHOUSE_FLOW = Object.freeze(Object.values(WAREHOUSE_STATUS));
export const INVOICEABLE_WAREHOUSE_STATUSES = Object.freeze([WAREHOUSE_STATUS.PACKED, WAREHOUSE_STATUS.DISPATCHED]);

// Written by the mobile app / Fleet module only.
export const DELIVERY_STATUS = Object.freeze({
  SCHEDULED: 'scheduled',
  DISPATCHED: 'dispatched',
  IN_TRANSIT: 'in_transit',
  PARTIALLY_DELIVERED: 'partially_delivered',
  DELIVERED: 'delivered',
  FAILED: 'failed',
});
export const OPEN_DELIVERY_STATUSES = Object.freeze([
  DELIVERY_STATUS.SCHEDULED,
  DELIVERY_STATUS.DISPATCHED,
  DELIVERY_STATUS.IN_TRANSIT,
]);

export const ADJUSTMENT_STATUS = Object.freeze({
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
});

// Written by the Finance module only.
export const VERIFICATION_STATUSES = Object.freeze(['pending', 'verified', 'rejected']);
export const PAYMENT_STATUSES = Object.freeze(['unpaid', 'partially_paid', 'paid']);
