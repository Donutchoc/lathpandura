import PDFDocument from 'pdfkit';
import { config } from '../../core/config.js';

/** A cell that starts with = + - @ could run as a formula in Excel. Neutralise it. */
function csvCell(value) {
  let text = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text) && Number.isNaN(Number(text))) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv({ columns, rows, totals }) {
  const lines = [columns.map((c) => csvCell(c.title)).join(',')];
  for (const row of rows) lines.push(columns.map((c) => csvCell(row[c.key])).join(','));
  if (totals) lines.push(columns.map((c) => csvCell(totals[c.key])).join(','));
  // The BOM makes Excel read the file as UTF-8.
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

const money = (value) => Number(value).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const show = (column, value) => (value == null ? '' : column.money ? money(value) : String(value));

export function renderReportPdf({ title, subtitle, columns, rows, totals }, stream) {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 36, info: { Title: title, Author: config.company.name } });
  doc.pipe(stream);

  const left = 36;
  const width = doc.page.width - 72;
  const flexTotal = columns.reduce((sum, c) => sum + (c.flex ?? 1), 0);
  let x = left;
  const layout = columns.map((c) => {
    const w = (width * (c.flex ?? 1)) / flexTotal;
    const col = { ...c, x, w, align: c.numeric ? 'right' : 'left' };
    x += w;
    return col;
  });

  const header = (y) => {
    doc.rect(left, y, width, 20).fill('#0a3a8c');
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(9);
    for (const c of layout) doc.text(c.title, c.x + 4, y + 6, { width: c.w - 8, align: c.align, lineBreak: false });
    doc.fillColor('#0f172a').font('Helvetica').fontSize(9);
    return y + 24;
  };

  doc.font('Helvetica-Bold').fontSize(14).fillColor('#0a3a8c').text(config.company.name, left, 36);
  doc.fontSize(12).fillColor('#0f172a').text(title);
  doc.font('Helvetica').fontSize(9).fillColor('#475569').text(subtitle);

  let y = header(doc.y + 10);
  const bottom = doc.page.height - 50;
  const drawRow = (row, bold = false) => {
    if (y + 16 > bottom) {
      doc.addPage();
      y = header(36);
    }
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica');
    for (const c of layout) doc.text(show(c, row[c.key]), c.x + 4, y, { width: c.w - 8, align: c.align, lineBreak: false, ellipsis: true });
    y += 16;
    doc.moveTo(left, y - 4).lineTo(left + width, y - 4).strokeColor('#e2e8f0').stroke();
  };

  if (!rows.length) doc.text('No data for the selected filters.', left, y);
  for (const row of rows) drawRow(row);
  if (totals && rows.length) drawRow(totals, true);

  doc.end();
}
