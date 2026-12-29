import { BadRequestException, Body, ConflictException, Controller, Delete, Get, Headers, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { WarehouseAuthService } from './warehouse-auth.service';

@Controller('warehouses/:id/locations')
export class LocationsController {
  constructor(private readonly db: DatabaseService, private readonly auth: WarehouseAuthService) {}

  private async query(sql: string, params: unknown[] = []) {
    return (await this.db.getPool().query(sql, params)).rows;
  }

  @Get()
  async list(@Param('id', ParseIntPipe) id: number, @Headers('authorization') h?: string) {
    this.auth.verify(id, h);
    return {
      bins: await this.query(
        `SELECT b.bin_id AS id, b.zone, b.rack, b.bin_code AS code, b.storage_type AS type, b.capacity::float AS capacity,
                COALESCE(SUM(s.quantity), 0)::float AS used,
                COALESCE(json_agg(json_build_object('productId', p.product_id, 'name', p.product_name, 'quantity', s.quantity::float))
                  FILTER (WHERE s.product_id IS NOT NULL), '[]') AS items
         FROM warehouse_bin b
         LEFT JOIN bin_stock s ON s.bin_id = b.bin_id
         LEFT JOIN product p ON p.product_id = s.product_id
         WHERE b.warehouse_id = $1 GROUP BY b.bin_id ORDER BY b.zone, b.rack, b.bin_code`, [id]),
      products: await this.query(
        `SELECT p.product_id AS id, p.product_name AS name,
                (i.quantity_on_hand - COALESCE((SELECT SUM(s.quantity) FROM bin_stock s
                   JOIN warehouse_bin b ON b.bin_id = s.bin_id
                   WHERE b.warehouse_id = $1 AND s.product_id = p.product_id), 0))::float AS unplaced
         FROM inventory i JOIN product p ON p.product_id = i.product_id
         WHERE i.warehouse_id = $1 ORDER BY p.product_name`, [id]),
    };
  }

  @Post('bins')
  async addBin(@Param('id', ParseIntPipe) id: number, @Body() b: Record<string, string>, @Headers('authorization') h?: string) {
    this.auth.verify(id, h);
    const [zone, rack, code] = [b.zone, b.rack, b.code].map((v) => v?.trim().toUpperCase());
    if (!zone || !rack || !code || !(Number(b.capacity) > 0)) throw new BadRequestException('Zone, rack, bin and capacity are required');
    const added = await this.query(
      `INSERT INTO warehouse_bin (warehouse_id, zone, rack, bin_code, storage_type, capacity)
       VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING RETURNING bin_id`,
      [id, zone, rack, code, b.type, b.capacity]);
    if (!added.length) throw new ConflictException('This bin code already exists in that rack');
  }

  @Delete('bins/:binId')
  async removeBin(@Param('id', ParseIntPipe) id: number, @Param('binId', ParseIntPipe) binId: number, @Headers('authorization') h?: string) {
    this.auth.verify(id, h);
    const removed = await this.query(
      `DELETE FROM warehouse_bin WHERE bin_id = $1 AND warehouse_id = $2
       AND NOT EXISTS (SELECT 1 FROM bin_stock WHERE bin_id = $1) RETURNING bin_id`, [binId, id]);
    if (!removed.length) throw new ConflictException('Empty the bin before deleting it');
  }

  // Sets how much of a product is in a bin. 0 takes it out.
  @Put('bins/:binId/stock')
  async setStock(@Param('id', ParseIntPipe) id: number, @Param('binId', ParseIntPipe) binId: number,
    @Body() b: { productId: string; quantity: string }, @Headers('authorization') h?: string) {
    this.auth.verify(id, h);
    const quantity = Number(b.quantity);
    if (!b.productId || !(quantity >= 0)) throw new BadRequestException('Select a product and a quantity');
    const client = await this.db.getPool().connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock($1)', [id]);
      const { rows: [r] } = await client.query(
        `SELECT b.capacity::float AS capacity,
           COALESCE((SELECT SUM(quantity) FROM bin_stock WHERE bin_id = b.bin_id AND product_id <> $3), 0)::float AS others,
           COALESCE((SELECT quantity FROM bin_stock WHERE bin_id = b.bin_id AND product_id = $3), 0)::float AS current,
           COALESCE((SELECT quantity_on_hand FROM inventory WHERE warehouse_id = $2 AND product_id = $3), 0)::float AS stock,
           COALESCE((SELECT SUM(s.quantity) FROM bin_stock s JOIN warehouse_bin x ON x.bin_id = s.bin_id
             WHERE x.warehouse_id = $2 AND s.product_id = $3 AND x.bin_id <> b.bin_id), 0)::float AS elsewhere
         FROM warehouse_bin b WHERE b.bin_id = $1 AND b.warehouse_id = $2`, [binId, id, b.productId]);
      if (!r) throw new BadRequestException('Bin not found');
      if (quantity > r.current) {
        if (r.others + quantity > r.capacity) throw new ConflictException('This is more than the bin can hold');
        if (r.elsewhere + quantity > r.stock) throw new ConflictException('This is more than the stock not yet placed');
      }
      if (quantity === 0) {
        await client.query('DELETE FROM bin_stock WHERE bin_id = $1 AND product_id = $2', [binId, b.productId]);
      } else {
        await client.query(
          `INSERT INTO bin_stock (bin_id, product_id, quantity) VALUES ($1, $2, $3)
           ON CONFLICT (bin_id, product_id) DO UPDATE SET quantity = EXCLUDED.quantity`, [binId, b.productId, quantity]);
      }
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }
}