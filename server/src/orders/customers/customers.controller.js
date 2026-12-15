import * as service from './customers.service.js';

export async function list(req, res) {
  res.json(await service.list(req.valid.query));
}
export async function lookups(_req, res) {
  res.json(await service.lookups());
}
export async function get(req, res) {
  res.json({ customer: await service.get(req.valid.params.id) });
}
export async function create(req, res) {
  res.status(201).json({ customer: await service.create(req.user, req.valid.body) });
}
export async function update(req, res) {
  res.json({ customer: await service.update(req.user, req.valid.params.id, req.valid.body) });
}
export async function setStatus(req, res) {
  res.json({ customer: await service.setActive(req.user, req.valid.params.id, req.valid.body.isActive) });
}
