import { Router } from 'express';
import { z } from 'zod';
import { config } from '../../core/config.js';
import { db } from '../../core/db.js';
import { dateText, limit, page, search } from '../../core/schemas.js';
import { addDateRange, likePattern, offsetOf, paginate, whereBuilder } from '../../core/sql.js';
import { validate } from '../../middleware/validate.js';

// Record types that belong to the Orders module.
const ENTITY_TYPES = ['customer', 'sales_order', 'invoice', 'delivery', 'invoice_adjustment'];

const listQuery = z.strictObject({
  page,
  limit,
  entityType: z.enum(ENTITY_TYPES).optional(),
  search: search.optional(),
  from: dateText.optional(),
  to: dateText.optional(),
});

/**
 * /api/v1/audit-logs (FR-16) - READ-ONLY. Shows Orders records plus the
 * signed-in user's own account activity. There is no route to change or
 * delete an audit record, and the database blocks it as well.
 */
export const auditRouter = Router();

auditRouter.get('/', validate({ query: listQuery }), async (req, res) => {
  const f = req.valid.query;
  const where = whereBuilder();
  if (f.entityType) {
    where.add('l.entity_type = ?', f.entityType);
  } else {
    where.raw(`(l.entity_type = any(${where.param(ENTITY_TYPES)}::text[]) or l.actor_user_id = ${where.param(req.user.id)})`);
  }
  if (f.search) {
    where.add("(l.entity_label ilike ? escape '\\' or l.actor_name ilike ? escape '\\' or l.action ilike ? escape '\\')", likePattern(f.search));
  }
  addDateRange(where, 'l.created_at', f, config.timezone);

  const { rows } = await db.query(
    `select l.id, l.actor_name, l.action, l.entity_type, l.entity_id, l.entity_label, l.details, l.created_at,
            count(*) over() as total_count
     from audit_logs l ${where.sql}
     order by l.created_at desc, l.id desc
     limit ${where.param(f.limit)} offset ${where.param(offsetOf(f))}`,
    where.params,
  );
  res.json(paginate(rows, f));
});
