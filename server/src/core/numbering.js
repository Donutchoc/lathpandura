import { config } from './config.js';

const FORMATS = {
  CUS: { yearly: false, pad: 5 },
  SO: { yearly: true, pad: 6 },
  INV: { yearly: true, pad: 6 },
  DLV: { yearly: true, pad: 6 },
  ADJ: { yearly: true, pad: 6 },
};

/**
 * Next document number, e.g. SO-2026-000012 or CUS-00007.
 * Call it inside the transaction that creates the document: the counter row
 * stays locked until commit, so numbers are unique and have no gaps.
 */
export async function nextDocumentNo(q, type) {
  const format = FORMATS[type];
  if (!format) throw new Error(`Unknown document type: ${type}`);
  const { rows } = await q.query(
    `select y.year, next_document_no($1::text, case when $2::boolean then y.year else 0 end) as value
     from (select extract(year from now() at time zone $3::text)::integer as year) y`,
    [type, format.yearly, config.timezone],
  );
  const { year, value } = rows[0];
  const number = String(value).padStart(format.pad, '0');
  return format.yearly ? `${type}-${year}-${number}` : `${type}-${number}`;
}
