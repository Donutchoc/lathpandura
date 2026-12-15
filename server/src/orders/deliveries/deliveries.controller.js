import * as service from './deliveries.service.js';

export async function list(req, res) {
  res.json(await service.list(req.valid.query));
}
export async function schedulableOrders(req, res) {
  res.json({ data: await service.schedulableOrders(req.valid.query) });
}
export async function resources(req, res) {
  res.json(await service.resources(req.valid.query));
}
export async function get(req, res) {
  res.json({ delivery: await service.get(req.valid.params.id) });
}
export async function create(req, res) {
  res.status(201).json({ delivery: await service.create(req.user, req.valid.body) });
}
export async function reschedule(req, res) {
  res.json({ delivery: await service.reschedule(req.user, req.valid.params.id, req.valid.body) });
}
