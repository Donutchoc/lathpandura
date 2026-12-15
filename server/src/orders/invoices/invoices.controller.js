import { renderInvoicePdf } from './invoices.pdf.js';
import * as service from './invoices.service.js';

export async function list(req, res) {
  res.json(await service.list(req.valid.query));
}
export async function get(req, res) {
  res.json({ invoice: await service.get(req.valid.params.id) });
}
export async function generate(req, res) {
  res.status(201).json({ invoice: await service.generate(req.user, req.valid.params.orderId) });
}
export async function pdf(req, res) {
  const invoice = await service.get(req.valid.params.id);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${invoice.invoiceNo}.pdf"`);
  renderInvoicePdf(invoice, res);
}
