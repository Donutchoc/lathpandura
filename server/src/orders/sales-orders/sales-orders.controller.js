import * as service from './sales-orders.service.js';

export async function list(req, res) {
  res.json(await service.list(req.valid.query));
}
export async function preview(req, res) {
  res.json(await service.preview(req.valid.body));
}
export async function get(req, res) {
  res.json({ order: await service.get(req.valid.params.id) });
}
export async function history(req, res) {
  res.json({ data: await service.history(req.valid.params.id) });
}
export async function create(req, res) {
  res.status(201).json({ order: await service.createDraft(req.user, req.valid.body) });
}
export async function update(req, res) {
  res.json({ order: await service.updateDraft(req.user, req.valid.params.id, req.valid.body) });
}
export async function confirm(req, res) {
  res.json({ order: await service.confirm(req.user, req.valid.params.id, req.valid.body) });
}
export async function cancel(req, res) {
  res.json({ order: await service.cancel(req.user, req.valid.params.id, req.valid.body) });
}
