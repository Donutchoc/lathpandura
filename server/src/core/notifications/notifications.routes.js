import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { boolText, idParams, limit, page } from '../schemas.js';
import * as service from './notifications.service.js';

const listQuery = z.strictObject({ page, limit, unread: boolText.optional() });

/** /api/v1/notifications - each user sees only their own (FR-14) */
export const notificationsRouter = Router();
notificationsRouter.use(authenticate);

notificationsRouter.get('/', validate({ query: listQuery }), async (req, res) => {
  res.json(await service.list(req.user.id, req.valid.query));
});

notificationsRouter.get('/unread-count', async (req, res) => {
  res.json({ count: await service.unreadCount(req.user.id) });
});

notificationsRouter.patch('/read-all', async (req, res) => {
  await service.markAllRead(req.user.id);
  res.status(204).end();
});

notificationsRouter.patch('/:id/read', validate({ params: idParams }), async (req, res) => {
  await service.markRead(req.user.id, req.valid.params.id);
  res.status(204).end();
});
