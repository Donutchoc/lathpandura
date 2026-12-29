import { BadRequestException, Body, ConflictException, Controller, Get, Headers, Param, ParseIntPipe, Post } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { WarehouseAuthService } from './warehouse-auth.service';

const TODAY = `(NOW() AT TIME ZONE 'Asia/Colombo')::date`;

@Controller('warehouses/:id/batches')
export class BatchesController {
  constructor(private readonly db: DatabaseService, private readonly auth: WarehouseAuthService) {}

  private async query(sql: string, params: unknown[] = []) {
    return (await this.db.getPool().query(sql, params)).rows;
  }

  @Get()
  async list(@Param('id', ParseIntPipe) id: number, @Headers('authorization') h?: string) {
    this.auth.verify(id, h);
    return {
      batches: await this.query(
        `SELECT b.batch_id AS id, p.product_name AS product, b.batch_number AS number, b.quantity::float AS quantity,
                to_char(b.expiry_date, 'YYYY-MM-DD') AS expiry, (b.expiry_date - ${TODAY}) AS days,
                COALESCE((SELECT json_agg(json_build_object('id', x.issue_id, 'quantity', x.quantity::float,
                    'date', to_char(x.issued_at, 'YYYY-MM-DD'), 'customer', c.customer_name) ORDER BY x.issue_id)
                  FROM batch_issue x
                  LEFT JOIN stock_request r ON r.request_id = x.request_id
                  LEFT JOIN customer c ON c.customer_id = r.customer_id
                  WHERE x.batch_id = b.batch_id), '[]') AS issues
         FROM stock_batch b JOIN product p ON p.product_id = b.product_id
         WHERE b.warehouse_id = $1 ORDER BY b.expiry_date, b.batch_id`, [id]),
      products: await this.query(
        `SELECT p.product_id AS id, p.product_name AS name,
                (i.quantity_on_hand - COALESCE((SELECT SUM(quantity) FROM stock_batch
                  WHERE warehouse_id = $1 AND product_id = p.product_id), 0))::float AS unbatched
         FROM inventory i JOIN product p ON p.product_id = i.product_id
         WHERE i.warehouse_id = $1 ORDER BY p.product_name`, [id]),
    };
  }

  // Labels stock that is already in the warehouse; it does not add new stock.
  @Post()
  async add(@Param('id', ParseIntPipe) id: number, @Body() b: Record<string, string>, @Headers('authorization') h?: string) {
    this.auth.verify(id, h);
    const number = b.number?.trim();
    if (!b.productId || !number || !b.expiry || !(Number(b.quantity) > 0)) {
      throw new BadRequestException('Product, batch number, expiry date and quantity are required');
    }
    const added = await this.query(
      `INSERT INTO stock_batch (warehouse_id, product_id, batch_number, expiry_date, quantity)
       SELECT $1, $2, $3, $4, $5 FROM inventory i
       WHERE i.warehouse_id = $1 AND i.product_id = $2
         AND i.quantity_on_hand >= $5::numeric + COALESCE((SELECT SUM(quantity) FROM stock_batch WHERE warehouse_id = $1 AND product_id = $2), 0)
       ON CONFLICT DO NOTHING RETURNING batch_id`,
      [id, b.productId, number, b.expiry, b.quantity]);
    if (!added.length) throw new ConflictException('Batch number already used, or quantity is more than the stock without a batch');
  }

  @Post(':batchId/write-off')
  async writeOff(@Param('id', ParseIntPipe) id: number, @Param('batchId', ParseIntPipe) batchId: number,
    @Headers('authorization') h?: string) {
    this.auth.verify(id, h);
    const done = await this.query(
      `WITH old AS (
         SELECT batch_id, product_id, quantity FROM stock_batch
         WHERE batch_id = $1 AND warehouse_id = $2 AND quantity > 0 AND expiry_date < ${TODAY} FOR UPDATE),
       cleared AS (UPDATE stock_batch SET quantity = 0 WHERE batch_id IN (SELECT batch_id FROM old)),
       logged AS (INSERT INTO batch_issue (batch_id, quantity) SELECT batch_id, quantity FROM old)
       UPDATE inventory i SET quantity_on_hand = GREATEST(0, i.quantity_on_hand - old.quantity), updated_at = NOW()
       FROM old WHERE i.warehouse_id = $2 AND i.product_id = old.product_id RETURNING i.inventory_id`,
      [batchId, id]);
    if (!done.length) throw new ConflictException('Only expired batches with stock can be removed');
  }
}