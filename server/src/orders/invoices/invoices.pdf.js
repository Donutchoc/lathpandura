import PDFDocument from 'pdfkit';
import { config } from '../../core/config.js';

const money = (value) =>
  Number(value).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dateOf = (value) =>
  new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: config.timezone });
const label = (value) => String(value).replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase());

const COLUMNS = [
  { key: 'no', title: '#', x: 40, width: 20, align: 'left' },
  { key: 'product', title: 'Product', x: 62, width: 190, align: 'left' },
  { key: 'qty', title: 'Qty', x: 255, width: 40, align: 'right' },
  { key: 'price', title: 'Unit price', x: 298, width: 62, align: 'right' },
  { key: 'discount', title: 'Discount', x: 363, width: 60, align: 'right' },
  { key: 'vat', title: 'VAT', x: 426, width: 55, align: 'right' },
  { key: 'net', title: 'Net', x: 484, width: 71, align: 'right' },
];

function tableHeader(doc, y) {
  doc.rect(40, y, 515, 20).fill('#0a3a8c');
  doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(9);
  for (const col of COLUMNS) doc.text(col.title, col.x + 3, y + 6, { width: col.width - 6, align: col.align });
  doc.fillColor('#0f172a').font('Helvetica');
  return y + 24;
}

/** Writes the invoice as a PDF into the given stream (the HTTP response). */
export function renderInvoicePdf(invoice, stream) {
  const doc = new PDFDocument({ size: 'A4', margin: 40, info: { Title: `Invoice ${invoice.invoiceNo}`, Author: config.company.name } });
  doc.pipe(stream);

  // Company block
  doc.font('Helvetica-Bold').fontSize(16).fillColor('#0a3a8c').text(config.company.name, 40, 40);
  doc.font('Helvetica').fontSize(9).fillColor('#475569');
  for (const line of [config.company.address, config.company.phone && `Tel: ${config.company.phone}`, config.company.vatNo && `VAT Reg. No: ${config.company.vatNo}`]) {
    if (line) doc.text(line);
  }

  // Invoice block
  doc.font('Helvetica-Bold').fontSize(18).fillColor('#0f172a').text('TAX INVOICE', 340, 40, { width: 215, align: 'right' });
  doc.font('Helvetica').fontSize(10).fillColor('#0f172a');
  doc.text(`Invoice No: ${invoice.invoiceNo}`, 340, 66, { width: 215, align: 'right' });
  doc.text(`Date: ${dateOf(invoice.createdAt)}`, { width: 215, align: 'right' });
  doc.text(`Order No: ${invoice.orderNo}`, { width: 215, align: 'right' });
  if (invoice.revision > 1) doc.text(`Revision: ${invoice.revision}`, { width: 215, align: 'right' });

  // Customer block
  let y = 135;
  doc.moveTo(40, y - 10).lineTo(555, y - 10).strokeColor('#cbd5e1').stroke();
  doc.font('Helvetica-Bold').fontSize(9).fillColor('#475569').text('BILL TO', 40, y);
  doc.font('Helvetica-Bold').fontSize(11).fillColor('#0f172a').text(`${invoice.customerName} (${invoice.customerCode})`, 40, y + 13);
  doc.font('Helvetica').fontSize(10).text(invoice.customerAddress, { width: 300 });
  doc.text(`Tel: ${invoice.customerContactNo}`);
  doc.text(`Route: ${invoice.routeName} - ${invoice.areaName}`);

  // Lines
  y = tableHeader(doc, Math.max(doc.y + 14, 215));
  doc.fontSize(9);
  for (const item of invoice.items) {
    const name = `${item.productName}${item.isFreeIssue ? ' (FREE ISSUE)' : ''}\n${item.productCode}`;
    const rowHeight = Math.max(doc.heightOfString(name, { width: COLUMNS[1].width - 6 }), 12) + 8;
    if (y + rowHeight > 720) {
      doc.addPage();
      y = tableHeader(doc, 40);
      doc.fontSize(9);
    }
    const cells = {
      no: String(item.lineNo),
      product: name,
      qty: `${item.quantity} ${item.unit}`,
      price: money(item.unitPrice),
      discount: money(item.discountAmount),
      vat: money(item.vatAmount),
      net: money(item.lineNet),
    };
    for (const col of COLUMNS) doc.text(cells[col.key], col.x + 3, y, { width: col.width - 6, align: col.align });
    y += rowHeight;
    doc.moveTo(40, y - 4).lineTo(555, y - 4).strokeColor('#e2e8f0').stroke();
  }

  // Totals
  if (y + 110 > 780) {
    doc.addPage();
    y = 40;
  }
  y += 8;
  const totals = [
    ['Gross amount', invoice.grossTotal],
    ['Discount', `-${money(invoice.discountTotal)}`],
    ['VAT', invoice.vatTotal],
  ];
  doc.fontSize(10);
  for (const [name, value] of totals) {
    doc.font('Helvetica').text(name, 363, y, { width: 100 });
    doc.text(typeof value === 'string' && value.startsWith('-') ? value : money(value), 463, y, { width: 89, align: 'right' });
    y += 16;
  }
  doc.rect(363, y, 192, 24).fill('#eaf1fc');
  doc.fillColor('#0a3a8c').font('Helvetica-Bold').fontSize(11);
  doc.text('Net total (LKR)', 369, y + 7, { width: 100 });
  doc.text(money(invoice.netTotal), 463, y + 7, { width: 89, align: 'right' });

  doc.fillColor('#475569').font('Helvetica').fontSize(9);
  doc.text(`Verification: ${label(invoice.verificationStatus)}    Payment: ${label(invoice.paymentStatus)}`, 40, y + 7, { width: 300 });
  doc.text('This is a computer-generated invoice.', 40, 790, { width: 515, align: 'center', lineBreak: false });

  doc.end();
}
