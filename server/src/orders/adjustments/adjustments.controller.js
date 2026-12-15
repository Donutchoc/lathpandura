import * as service from './adjustments.service.js';

export async function list(req, res) {
  res.json(await service.list(req.valid.query));
}
export async function get(req, res) {
  res.json({ adjustment: await service.get(req.valid.params.id) });
}
export async function approve(req, res) {
  res.json({ adjustment: await service.approve(req.user, req.valid.params.id) });
}
export async function reject(req, res) {
  res.json({ adjustment: await service.reject(req.user, req.valid.params.id, req.valid.body) });
}
