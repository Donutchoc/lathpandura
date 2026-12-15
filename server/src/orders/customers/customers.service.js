import { recordAudit } from '../../core/audit.js';
import { db } from '../../core/db.js';
import { notFound, validationError } from '../../core/errors.js';
import { nextDocumentNo } from '../../core/numbering.js';
import * as masterdata from '../integrations/masterdata.js';
import * as repo from './customers.repository.js';

const fieldError = (field, message) => validationError([{ in: 'body', field, message }]);

/** The area and route must exist, and the route must belong to the area (FR-03). */
async function checkReferences(q, data) {
  if (!(await repo.lookupExists(q, 'channel', data.channelCode))) throw fieldError('channelCode', 'Choose a customer channel from the list');
  if (!(await repo.lookupExists(q, 'type', data.typeCode))) throw fieldError('typeCode', 'Choose a customer type from the list');
  if (!(await masterdata.getArea(q, data.areaId))) throw fieldError('areaId', 'Choose an area from the list');
  const route = await masterdata.getRoute(q, data.routeId);
  if (!route) throw fieldError('routeId', 'Choose a sales route from the list');
  if (route.areaId !== data.areaId) throw fieldError('routeId', 'This sales route does not belong to the selected area');
}

export const list = (filters) => repo.list(db, filters);
export const lookups = () => repo.lookups(db);

export async function get(customerId) {
  const customer = await repo.findById(db, customerId);
  if (!customer) throw notFound('Customer');
  return customer;
}

export async function create(actor, data) {
  return db.tx(async (q) => {
    await checkReferences(q, data);
    const code = await nextDocumentNo(q, 'CUS');
    const customerId = await repo.insert(q, { ...data, code }, actor.id);
    await recordAudit(q, { actor, action: 'customer.create', entityType: 'customer', entityId: customerId, entityLabel: `${code} ${data.shopName}`, details: data });
    return repo.findById(q, customerId);
  });
}

export async function update(actor, customerId, data) {
  return db.tx(async (q) => {
    const before = await repo.findById(q, customerId, { forUpdate: true });
    if (!before) throw notFound('Customer');
    await checkReferences(q, data);
    await repo.update(q, customerId, data, actor.id);

    const changes = {};
    for (const key of Object.keys(data)) {
      if (before[key] !== data[key]) changes[key] = { from: before[key], to: data[key] };
    }
    await recordAudit(q, { actor, action: 'customer.update', entityType: 'customer', entityId: customerId, entityLabel: `${before.code} ${data.shopName}`, details: { changes } });
    return repo.findById(q, customerId);
  });
}

export async function setActive(actor, customerId, isActive) {
  return db.tx(async (q) => {
    const before = await repo.findById(q, customerId, { forUpdate: true });
    if (!before) throw notFound('Customer');
    if (before.isActive !== isActive) {
      await repo.setActive(q, customerId, isActive, actor.id);
      await recordAudit(q, { actor, action: isActive ? 'customer.activate' : 'customer.deactivate', entityType: 'customer', entityId: customerId, entityLabel: `${before.code} ${before.shopName}` });
    }
    return repo.findById(q, customerId);
  });
}
