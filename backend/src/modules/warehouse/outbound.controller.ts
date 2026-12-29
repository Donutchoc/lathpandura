import { ConflictException, Controller, Get, Headers, NotFoundException, Param, ParseIntPipe, Post } from '@nestjs/common';
import type { Pool } from 'pg';
import { DatabaseService } from '../../database/database.service';
import { WarehouseAuthService } from './warehouse-auth.service';

type Db = Pick<Pool, 'query'>;
const TODAY = `(NOW() AT TIME ZONE 'Asia/Colombo')::date`;

@Controller('warehouses/:id/outbound')
export class OutboundController {
  constructor(private readonly db: DatabaseService, private readonly auth: WarehouseAuthService) {}

  private async rows(db: Db, sql: string, params: unknown[] = []) {
    return (await db.query(sql, params)).rows;
  }

  private list(warehouseId: number, status: string, order: string) {
    return this.rows(this.db.getPool(),
      `SELECT r.request_id AS id, to_char(r.required_date, 'YYYY-MM-DD') AS "requiredDate",
              to_char(r.updated_at, 'YYYY-MM-DD HH24:MI') AS "updatedAt",
              c.customer_name AS "customerName", c.phone AS "customerPhone", c.address AS "customerAddress",
              u.full_name AS "repName",
              COALESCE(json_agg(json_build_object('productId', p.product_id, 'product', p.product_name, 'unit', p.unit,
                'quantity', ri.quantity::float, 'inStock', COALESCE(i.quantity_on_hand, 0)::float) ORDER BY ri.item_id)
                FILTER (WHERE ri.item_id IS NOT NULL), '[]') AS items
       FROM stock_request r
       JOIN customer c ON c.customer_id = r.customer_id
       JOIN app_user u ON u.user_id = r.sales_rep_id
       LEFT JOIN stock_request_item ri ON ri.request_id = r.request_id
       LEFT JOIN product p ON p.product_id = ri.product_id
       LEFT JOIN inventory i ON i.product_id = ri.product_id AND i.warehouse_id = r.warehouse_id
       WHERE r.warehouse_id = $1 AND r.status = $2
       GROUP BY r.request_id, c.customer_id, u.user_id
       ORDER BY ${order} LIMIT 100`, [warehouseId, status]);
  }

  @Get()
  async overview(@Param('id', ParseIntPipe) id: number, @Headers('authorization') h?: string) {
    this.auth.verify(id, h);
    return {
      ready: await this.list(id, 'APPROVED', 'r.required_date, r.request_id'),
      dispatched: await this.list(id, 'DISPATCHED', 'r.updated_at DESC'),
    };
  }

  @Post(':requestId/dispatch')
  async dispatch(@Param('id', ParseIntPipe) id: number, @Param('requestId', ParseIntPipe) requestId: number,
    @Headers('authorization') h?: string) {
    this.auth.verify(id, h);
    const client = await this.db.getPool().connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock($1)', [id]);

      const [request] = await this.rows(client,
        `SELECT r.status, r.sales_rep_id, c.customer_name AS name FROM stock_request r
         JOIN customer c ON c.customer_id = r.customer_id
         WHERE r.request_id = $1 AND r.warehouse_id = $2 FOR UPDATE OF r`, [requestId, id]);
      if (!request) throw new NotFoundException('Request not found');
      if (request.status !== 'APPROVED') throw new ConflictException('Only approved requests can be dispatched');

      const items = await this.rows(client,
        `SELECT ri.product_id, p.product_name AS product, p.unit, ri.quantity::float AS quantity
         FROM stock_request_item ri JOIN product p ON p.product_id = ri.product_id
         WHERE ri.request_id = $1 ORDER BY ri.item_id`, [requestId]);
      if (!items.length) throw new ConflictException('This request has no items');

      const [staff] = await this.rows(client,
        'SELECT user_id FROM warehouse_staff WHERE warehouse_id = $1 AND assigned_to IS NULL LIMIT 1', [id]);
      if (!staff) throw new ConflictException('No staff user is assigned to this warehouse yet');

      for (const item of items) {
        const [{ usable }] = await this.rows(client,
          `SELECT (COALESCE((SELECT quantity_on_hand FROM inventory WHERE warehouse_id = $1 AND product_id = $2), 0)
             - COALESCE((SELECT SUM(quantity) FROM stock_batch WHERE warehouse_id = $1 AND product_id = $2 AND expiry_date < ${TODAY}), 0))::float AS usable`,
          [id, item.product_id]);
        if (usable < item.quantity) throw new ConflictException(`Not enough unexpired stock of ${item.product}`);

        // FEFO: take from the batch that expires first
        let left: number = item.quantity;
        const batches = await this.rows(client,
          `SELECT batch_id, quantity::float AS quantity FROM stock_batch
           WHERE warehouse_id = $1 AND product_id = $2 AND quantity > 0 AND expiry_date >= ${TODAY}
           ORDER BY expiry_date, batch_id FOR UPDATE`, [id, item.product_id]);
        for (const batch of batches) {
          const take = Math.min(left, batch.quantity);
          if (take <= 0) break;
          await this.rows(client, 'UPDATE stock_batch SET quantity = quantity - $1 WHERE batch_id = $2', [take, batch.batch_id]);
          await this.rows(client, 'INSERT INTO batch_issue (batch_id, request_id, quantity) VALUES ($1, $2, $3)', [batch.batch_id, requestId, take]);
          left = Math.round((left - take) * 1000) / 1000;
        }

        await this.rows(client,
          'UPDATE inventory SET quantity_on_hand = quantity_on_hand - $3, updated_at = NOW() WHERE warehouse_id = $1 AND product_id = $2',
          [id, item.product_id, item.quantity]);
        await this.rows(client,
          `INSERT INTO stock_transaction (warehouse_id, product_id, recorded_by, transaction_type, quantity, remarks)
           VALUES ($1, $2, $3, 'DISPATCHED', $4, $5)`,
          [id, item.product_id, staff.user_id, item.quantity, `Stock request #${requestId} for ${request.name}`]);
      }

      await this.rows(client, `UPDATE stock_request SET status = 'DISPATCHED', updated_at = NOW() WHERE request_id = $1`, [requestId]);

      const list = items.map((i) => `${i.product} x ${i.quantity} ${i.unit}`).join(', ');
      const managers = await this.rows(client,
        `SELECT DISTINCT u.user_id FROM app_user u
         JOIN user_role ur ON ur.user_id = u.user_id
         JOIN app_role ro ON ro.role_id = ur.role_id
         WHERE ro.role_name = 'CUSTOMER_ORDER_MANAGER' AND u.status = 'ACTIVE'`);
      for (const userId of [request.sales_rep_id, ...managers.map((m) => m.user_id)]) {
        await this.rows(client,
          `INSERT INTO notification (recipient_user_id, type, title, body, entity_type, entity_id)
           VALUES ($1, 'GOODS_DISPATCHED', 'Goods dispatched', $2, 'stock_request', $3)`,
          [userId, `${request.name}: ${list} left the warehouse.`, String(requestId)]);
      }

      await client.query('COMMIT');
      return { orderManagers: managers.length };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }
}