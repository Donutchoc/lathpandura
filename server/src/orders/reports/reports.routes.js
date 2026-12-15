import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { renderReportPdf, toCsv } from './reports.export.js';
import { salesQuery, statusQuery } from './reports.schema.js';
import * as service from './reports.service.js';

function send(res, report, { format, from, to }, name) {
  const fileName = `${name}_${from}_to_${to}`;
  if (format === 'csv') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}.csv"`);
    return res.send(toCsv(report));
  }
  if (format === 'pdf') {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}.pdf"`);
    return renderReportPdf(report, res);
  }
  return res.json(report);
}

/** /api/v1/reports (FR-15) - every report needs a date range. */
export const reportsRouter = Router();

reportsRouter.get('/sales', validate({ query: salesQuery }), async (req, res) => {
  const f = req.valid.query;
  send(res, await service.sales(f), f, `sales_by_${f.groupBy}`);
});

reportsRouter.get('/order-status', validate({ query: statusQuery }), async (req, res) => {
  const f = req.valid.query;
  send(res, await service.orderStatus(f), f, 'order_status');
});

reportsRouter.get('/delivery-status', validate({ query: statusQuery }), async (req, res) => {
  const f = req.valid.query;
  send(res, await service.deliveryStatus(f), f, 'delivery_status');
});
