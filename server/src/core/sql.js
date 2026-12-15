/** Small helpers for building list queries safely. Values always go in params. */

export function whereBuilder() {
  const clauses = [];
  const params = [];
  return {
    params,
    /** add('c.route_id = ?', 5)  - every ? becomes the same numbered parameter */
    add(clause, value) {
      params.push(value);
      clauses.push(clause.replaceAll('?', `$${params.length}`));
      return this;
    },
    raw(clause) {
      clauses.push(clause);
      return this;
    },
    param(value) {
      params.push(value);
      return `$${params.length}`;
    },
    get sql() {
      return clauses.length ? `where ${clauses.join(' and ')}` : '';
    },
  };
}

/** Text for ILIKE with the user's % _ \ characters treated as plain text. */
export const likePattern = (text) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

/** Sort column comes from a fixed map, never from user text. */
export function orderBy(sort, order, columns, fallback) {
  const column = columns[sort] ?? columns[fallback];
  return `${column} ${order === 'asc' ? 'asc' : 'desc'}`;
}

export function paginate(rows, { page, limit }) {
  const total = rows[0]?.totalCount ?? 0;
  const data = rows.map(({ totalCount: _total, ...row }) => row);
  return { data, meta: { page, limit, total } };
}

export const offsetOf = ({ page, limit }) => (page - 1) * limit;

/**
 * Filters a timestamptz column by whole days in the business time zone.
 * The column is compared directly, so its index can be used.
 */
export function addDateRange(where, column, { from, to }, timezone) {
  if (from) where.add(`${column} >= (?::date::timestamp at time zone '${timezone}')`, from);
  if (to) where.add(`${column} < ((?::date + 1)::timestamp at time zone '${timezone}')`, to);
}
