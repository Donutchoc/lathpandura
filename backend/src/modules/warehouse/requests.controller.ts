import { BadRequestException, Body, ConflictException, Controller, Get, Headers, NotFoundException, Param, ParseIntPipe, Post } from '@nestjs/common';
import type { Pool } from 'pg';
import { DatabaseService } from '../../database/database.service';
import { WarehouseAuthService } from './warehouse-auth.service';

type Db = Pick<Pool, 'query'>;

// The sales rep's notification is what makes a request show up for the warehouse manager.
const REF_NOTIFICATION = `FROM notification n
  WHERE n.type = 'STOCK_REQUEST' AND n.entity_type = 'stock_request' AND n.entity_id = r.request_id::text`;

interface RequestItem {
  productId: string; product: string; unit: string;
  quantity: string; available: number;
}

@Controller('warehouses/:id/requests')
export class RequestsController {
  constructor(private readonly db: DatabaseService, private readonly auth: WarehouseAuthService) {}

  private async rows(db: Db, sql: string, params: unknown[] = []) {
    return (await db.query(sql, params)).rows;
  }

  @Get('summary')
  async summary(@Param('id', ParseIntPipe) id: number, @Headers('authorization') h?: string) {
    this.auth.verify(id, h);
    const [row] = await this.rows(this.db.getPool(),
      `SELECT COUNT(*)::int AS pending FROM stock_request r
       WHERE r.warehouse_id = $1 AND r.status = 'PENDING' AND EXISTS (SELECT 1 ${REF_NOTIFICATION})`, [id]);
    return row;
  }

  @Get()
  async list(@Param('id', ParseIntPipe) id: number, @Headers('authorization') h?: string) {
    this.auth.verify(id, h);
    return this.load(this.db.getPool(), id);
  }

  @Post(':requestId/approve')
  async approve(@Param('id', ParseIntPipe) id: number, @Param('requestId', ParseIntPipe) requestId: number,
    @Headers('authorization') h?: string) {
    this.auth.verify(id, h);
    return this.inTransaction(id, async (db) => {
      const r = await this.find(db, id, requestId);
      this.ensureOpen(r.status);
      if (!r.canSupply) throw new ConflictException('There is not enough available stock for this request');
      await this.rows(db, `UPDATE stock_request SET status = 'APPROVED', proposed_date = NULL, updated_at = NOW() WHERE request_id = $1`, [requestId]);
      const [warehouse] = await this.rows(db, 'SELECT warehouse_name FROM warehouse WHERE warehouse_id = $1', [id]);
      const list = this.describe(r.items);
      await this.notify(db, requestId, 'STOCK_CONFIRMED', 'Stock confirmed',
        `${r.customerName}: stock is available for ${r.requiredDate} (${list}).`, [r.salesRepId]);
      const managers = await this.rows(db,
        `SELECT DISTINCT u.user_id FROM app_user u
         JOIN user_role ur ON ur.user_id = u.user_id
         JOIN app_role ro ON ro.role_id = ur.role_id
         WHERE ro.role_name = 'CUSTOMER_ORDER_MANAGER' AND u.status = 'ACTIVE'`);
      await this.notify(db, requestId, 'ORDER_READY', 'Order ready to schedule',
        `Deliver ${list} to ${r.customerName} (${r.customerPhone ?? 'no phone'}, ${r.customerAddress ?? 'no address'}) on ${r.requiredDate}. ` +
        `Sales rep: ${r.repName} (${r.repPhone ?? 'no phone'}). Warehouse: ${warehouse.warehouse_name}.`,
        managers.map((m) => m.user_id));
      return { orderManagers: managers.length };
    });
  }

  @Post(':requestId/supplier-reply')
  async supplierReply(@Param('id', ParseIntPipe) id: number, @Param('requestId', ParseIntPipe) requestId: number,
    @Body() b: { supplierId: string; canSupply: boolean; date?: string }, @Headers('authorization') h?: string) {
    this.auth.verify(id, h);
    if (!b.supplierId) throw new BadRequestException('Select the supplier you called');
    await this.inTransaction(id, async (db) => {
      const r = await this.find(db, id, requestId);
      this.ensureOpen(r.status);
      if (r.canSupply) throw new ConflictException('Stock is available, approve the request instead');
      const list = this.describe(r.items);
      if (b.canSupply) {
        await this.rows(db, `UPDATE stock_request SET status = 'ARRANGING', supplier_id = $1, proposed_date = NULL, updated_at = NOW() WHERE request_id = $2`, [b.supplierId, requestId]);
        await this.notify(db, requestId, 'STOCK_ARRANGING', 'Stock is being arranged',
          `${r.customerName}: the warehouse is loading stock from the supplier (${list}). It will be ready for ${r.requiredDate}.`, [r.salesRepId]);
      } else {
        if (!b.date || !/^\d{4}-\d{2}-\d{2}$/.test(b.date) || b.date <= r.requiredDate) {
          throw new BadRequestException('Enter the earliest possible date, after the required date');
        }
        await this.rows(db, `UPDATE stock_request SET status = 'DATE_PROPOSED', supplier_id = $1, proposed_date = $2, updated_at = NOW() WHERE request_id = $3`, [b.supplierId, b.date, requestId]);
        await this.notify(db, requestId, 'STOCK_DELAYED', 'Stock cannot be ready on time',
          `${r.customerName}: ${list} cannot be supplied by ${r.requiredDate}. The earliest possible date is ${b.date}.`, [r.salesRepId]);
      }
    });
  }

  private ensureOpen(status: string) {
    if (!['PENDING', 'ARRANGING', 'DATE_PROPOSED'].includes(status)) {
      throw new ConflictException('This request has already been completed');
    }
  }

  private describe(items: RequestItem[]) {
    return items.map((i) => `${i.product} x ${Number(i.quantity)} ${i.unit}`).join(', ');
  }

  private async notify(db: Db, requestId: number, type: string, title: string, body: string, userIds: (string | number)[]) {
    for (const userId of userIds) {
      await this.rows(db,
        `INSERT INTO notification (recipient_user_id, type, title, body, entity_type, entity_id)
         VALUES ($1, $2, $3, $4, 'stock_request', $5)`,
        [userId, type, title, body, String(requestId)]);
    }
  }

  private async inTransaction<T>(warehouseId: number, work: (db: Db) => Promise<T>): Promise<T> {
    const client = await this.db.getPool().connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock($1)', [warehouseId]);
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  private async find(db: Db, warehouseId: number, requestId: number) {
    const found = (await this.load(db, warehouseId)).find((r) => String(r.id) === String(requestId));
    if (!found) throw new NotFoundException('Request not found');
    return found;
  }

  private async load(db: Db, warehouseId: number) {
    const requests = await this.rows(db,
      `SELECT r.request_id AS id, r.status, r.sales_rep_id AS "salesRepId",
              to_char(r.required_date, 'YYYY-MM-DD') AS "requiredDate",
              to_char(r.proposed_date, 'YYYY-MM-DD') AS "proposedDate",
              to_char(r.created_at, 'YYYY-MM-DD') AS "createdAt",
              c.customer_name AS "customerName", c.phone AS "customerPhone", c.address AS "customerAddress",
              u.full_name AS "repName", u.phone AS "repPhone", s.supplier_name AS "supplierName",
              (SELECT n.body ${REF_NOTIFICATION} ORDER BY n.notification_id DESC LIMIT 1) AS "refMessage",
              (SELECT to_char(n.created_at, 'YYYY-MM-DD HH24:MI') ${REF_NOTIFICATION} ORDER BY n.notification_id DESC LIMIT 1) AS "sentAt"
       FROM stock_request r
       JOIN customer c ON c.customer_id = r.customer_id
       JOIN app_user u ON u.user_id = r.sales_rep_id
       LEFT JOIN supplier s ON s.supplier_id = r.supplier_id
       WHERE r.warehouse_id = $1 AND EXISTS (SELECT 1 ${REF_NOTIFICATION})
       ORDER BY r.request_id DESC`, [warehouseId]);
    const items = await this.rows(db,
      `SELECT ri.request_id AS "requestId", ri.product_id AS "productId", p.product_name AS product, p.unit, ri.quantity,
              GREATEST(0, COALESCE(i.quantity_on_hand, 0) - COALESCE((
                SELECT SUM(x.quantity) FROM stock_request_item x
                JOIN stock_request q ON q.request_id = x.request_id
                WHERE q.warehouse_id = $1 AND q.status = 'APPROVED'
                  AND x.product_id = ri.product_id AND q.request_id <> ri.request_id), 0))::float AS available
       FROM stock_request_item ri
       JOIN stock_request r ON r.request_id = ri.request_id
       JOIN product p ON p.product_id = ri.product_id
       LEFT JOIN inventory i ON i.product_id = ri.product_id AND i.warehouse_id = $1
       WHERE r.warehouse_id = $1 ORDER BY ri.item_id`, [warehouseId]);
    return requests.map((r) => {
      const mine: RequestItem[] = items.filter((i) => String(i.requestId) === String(r.id));
      return { ...r, items: mine, canSupply: mine.length > 0 && mine.every((i) => i.available >= Number(i.quantity)) };
    });
  }
}