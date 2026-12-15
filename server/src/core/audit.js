/**
 * Writes one audit record. Pass the transaction executor (q) so the record is
 * saved together with the action it describes, or not at all.
 */
export async function recordAudit(q, { actor, action, entityType, entityId = null, entityLabel = null, details = {} }) {
  await q.query(
    `insert into audit_logs (actor_user_id, actor_name, action, entity_type, entity_id, entity_label, details)
     values ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
    [
      actor?.id ?? null,
      actor?.name ?? 'System',
      action,
      entityType,
      entityId == null ? null : String(entityId),
      entityLabel,
      JSON.stringify(details),
    ],
  );
}
