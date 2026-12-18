import { BadRequestException, Body, ConflictException, Controller, Get, Headers, NotFoundException, Param, ParseIntPipe, Post } from '@nestjs/common';
import type { Pool } from 'pg';
import { DatabaseService } from '../../database/database.service';
import { WarehouseAuthService } from './warehouse-auth.service';

type Db = Pick<Pool, 'query'>;

interface ReceiveInput {
  orderId: string; invoiceNumber: string; invoiceDate: string; unitCost: string;
  invoicedQuantity: string; receivedQuantity: string; damagedQuantity: string;
}

@Controller('warehouses/:id/inbound')
export class InboundController {
  constructor(private readonly db: DatabaseService, private readonly auth: WarehouseAuthService) {}

  private async rows(db: Db, sql: string, params: unknown[] = []) {
    return (await db.query(sql, params)).rows;
  }

  @Get()
  async overview(@Param('id', ParseIntPipe) id: number, @Headers('authorization') h?: string) {
    this.auth.verify(id, h);
    const db = this.db.getPool();
    return {
      orders: await this.rows(db,
        `SELECT o.order_id AS id, s.supplier_name AS supplier, p.product_name AS product, p.unit,
                o.quantity::float AS ordered, o.received_quantity::float AS received,
                (o.quantity - o.received_quantity)::float AS remaining,
                to_char(o.ordered_at, 'YYYY-MM-DD') AS date
         FROM supplier_order o
         JOIN supplier s ON s.supplier_id = o.supplier_id
         JOIN product p ON p.product_id = o.product_id
         WHERE o.warehouse_id = $1 AND o.status = 'ORDERED' ORDER BY o.order_id`, [id]),
      receipts: await this.rows(db,
        `SELECT gr.goods_receipt_id AS id, to_char(gr.received_date, 'YYYY-MM-DD HH24:MI') AS date,
                s.supplier_name AS supplier, pi.invoice_number AS "invoiceNumber",
                p.product_name AS product, p.unit, gri.invoiced_quantity::float AS invoiced,
                gri.received_quantity::float AS received, gri.damaged_quantity::float AS damaged, gr.status
         FROM goods_receipt gr
         JOIN purchase_invoice pi ON pi.purchase_invoice_id = gr.purchase_invoice_id
         JOIN supplier s ON s.supplier_id = pi.supplier_id
         JOIN goods_receipt_item gri ON gri.goods_receipt_id = gr.goods_receipt_id
         JOIN product p ON p.product_id = gri.product_id
         WHERE pi.warehouse_id = $1 ORDER BY gr.goods_receipt_id DESC LIMIT 50`, [id]),
    };
  }

  @Post('receive')
  async receive(@Param('id', ParseIntPipe) id: number, @Body() b: ReceiveInput, @Headers('authorization') h?: string) {
    this.auth.verify(id, h);
    const invoiceNumber = b.invoiceNumber?.trim();
    const unitCost = Number(b.unitCost);
    const invoiced = Number(b.invoicedQuantity);
    const received = Number(b.receivedQuantity);
    const damaged = Number(b.damagedQuantity || 0);
    if (!invoiceNumber) throw new BadRequestException('Supplier invoice number is required');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.invoiceDate ?? '')) throw new BadRequestException('Invoice date is required');
    if (!(unitCost >= 0)) throw new BadRequestException('Unit cost cannot be negative');
    if (!(invoiced > 0)) throw new BadRequestException('Invoiced quantity must be more than 0');
    if (!(received > 0)) throw new BadRequestException('Received quantity must be more than 0');
    if (!(damaged >= 0) || damaged > received) throw new BadRequestException('Damaged quantity cannot be more than the received quantity');
    const good = received - damaged;

    const client = await this.db.getPool().connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock($1)', [id]);

      const [order] = await this.rows(client,
        `SELECT order_id, supplier_id, product_id, quantity::float AS quantity, received_quantity::float AS "receivedQuantity", status
         FROM supplier_order WHERE order_id = $1 AND warehouse_id = $2 FOR UPDATE`, [b.orderId, id]);
      if (!order) throw new NotFoundException('Order not found');
      if (order.status !== 'ORDERED') throw new ConflictException('This order is already closed');
      if (received > order.quantity - order.receivedQuantity) {
        throw new BadRequestException('Received quantity is more than what is still due on this order');
      }

      const [staff] = await this.rows(client,
        `SELECT user_id FROM warehouse_staff WHERE warehouse_id = $1 AND assigned_to IS NULL ORDER BY warehouse_staff_id LIMIT 1`, [id]);
      if (!staff) throw new ConflictException('No staff user is assigned to this warehouse yet. Ask the admin to assign one.');

      const [updated] = await this.rows(client,
        `UPDATE supplier_order SET received_quantity = received_quantity + $1,
                status = CASE WHEN received_quantity + $1 >= quantity THEN 'RECEIVED' ELSE 'ORDERED' END
         WHERE order_id = $2 RETURNING status`, [good, order.order_id]);

      let invoice;
      try {
        [invoice] = await this.rows(client,
          `INSERT INTO purchase_invoice (supplier_id, warehouse_id, invoice_number, invoice_date, total_amount, status)
           VALUES ($1, $2, $3, $4, ROUND($5::numeric, 2), $6) RETURNING purchase_invoice_id`,
          [order.supplier_id, id, invoiceNumber, b.invoiceDate, invoiced * unitCost,
            updated.status === 'RECEIVED' ? 'RECEIVED' : 'PARTIALLY_RECEIVED']);
      } catch (e) {
        if ((e as { code?: string }).code === '23505') {
          throw new ConflictException('This supplier invoice number has already been recorded');
        }
        throw e;
      }
      await this.rows(client,
        `INSERT INTO purchase_invoice_item (purchase_invoice_id, product_id, quantity, unit_cost, line_total)
         VALUES ($1, $2, $3, $4, ROUND($5::numeric, 2))`,
        [invoice.purchase_invoice_id, order.product_id, invoiced, unitCost, invoiced * unitCost]);

      const [receipt] = await this.rows(client,
        `INSERT INTO goods_receipt (purchase_invoice_id, received_by, status) VALUES ($1, $2, $3) RETURNING goods_receipt_id`,
        [invoice.purchase_invoice_id, staff.user_id, good > 0 ? 'RECEIVED' : 'REJECTED']);
      await this.rows(client,
        `INSERT INTO goods_receipt_item (goods_receipt_id, product_id, invoiced_quantity, received_quantity, damaged_quantity)
         VALUES ($1, $2, $3, $4, $5)`,
        [receipt.goods_receipt_id, order.product_id, invoiced, received, damaged]);
      await this.rows(client,
        'INSERT INTO supplier_order_receipt (goods_receipt_id, order_id) VALUES ($1, $2)',
        [receipt.goods_receipt_id, order.order_id]);

      if (good > 0) {
        await this.rows(client,
          `INSERT INTO inventory (warehouse_id, product_id, quantity_on_hand) VALUES ($1, $2, $3)
           ON CONFLICT (warehouse_id, product_id)
           DO UPDATE SET quantity_on_hand = inventory.quantity_on_hand + EXCLUDED.quantity_on_hand, updated_at = NOW()`,
          [id, order.product_id, good]);
        await this.rows(client,
          `INSERT INTO stock_transaction (warehouse_id, product_id, goods_receipt_id, recorded_by, transaction_type, quantity, remarks)
           VALUES ($1, $2, $3, $4, 'PURCHASE_RECEIVED', $5, $6)`,
          [id, order.product_id, receipt.goods_receipt_id, staff.user_id, good,
            `Invoice ${invoiceNumber}${damaged > 0 ? `, ${damaged} damaged` : ''}`]);
      }

      await client.query('COMMIT');
      return { goodQuantity: good, orderStatus: updated.status };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }
}