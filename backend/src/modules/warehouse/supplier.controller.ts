import { BadRequestException, Body, Controller, Get, Headers, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { WarehouseAuthService } from './warehouse-auth.service';

@Controller('warehouses/:id')
export class SupplierController {
  constructor(private readonly db: DatabaseService, private readonly auth: WarehouseAuthService) {}

  private async query(sql: string, params: unknown[] = []) {
    return (await this.db.getPool().query(sql, params)).rows;
  }

  @Get('supply')
  async supply(@Param('id', ParseIntPipe) id: number, @Headers('authorization') h?: string) {
    this.auth.verify(id, h);
    return {
      suppliers: await this.query(
        `SELECT supplier_id AS id, supplier_name AS name, contact_number AS phone
         FROM supplier WHERE status = 'ACTIVE' ORDER BY supplier_name`),
      products: await this.query(
        `SELECT p.product_id AS id, p.product_name AS name, COALESCE(i.quantity_on_hand, 0) AS stock
         FROM product p JOIN inventory i ON i.product_id = p.product_id AND i.warehouse_id = $1
         WHERE p.status = 'ACTIVE' ORDER BY stock, name`, [id]),
      orders: await this.query(
        `SELECT o.order_id AS id, s.supplier_name AS supplier, p.product_name AS product,
               o.quantity, o.received_quantity AS received, o.status, to_char(o.ordered_at, 'YYYY-MM-DD') AS date
         FROM supplier_order o
         JOIN supplier s ON s.supplier_id = o.supplier_id
         JOIN product p ON p.product_id = o.product_id
         WHERE o.warehouse_id = $1 ORDER BY o.order_id DESC`, [id]),
    };
  }

  @Post('suppliers')
  async addSupplier(@Param('id', ParseIntPipe) id: number, @Body() b: { name: string; phone: string },
    @Headers('authorization') h?: string) {
    this.auth.verify(id, h);
    if (!b.name?.trim() || !b.phone?.trim()) throw new BadRequestException('Name and phone are required');
    await this.query('INSERT INTO supplier (supplier_name, contact_number) VALUES ($1, $2)',
      [b.name.trim(), b.phone.trim()]);
  }

  @Post('orders')
  async addOrder(@Param('id', ParseIntPipe) id: number,
    @Body() b: { supplierId: string; productId: string; quantity: string },
    @Headers('authorization') h?: string) {
    this.auth.verify(id, h);
    if (!b.supplierId || !b.productId || !(Number(b.quantity) > 0)) {
      throw new BadRequestException('Supplier, product and quantity are required');
    }
    await this.query(
      'INSERT INTO supplier_order (warehouse_id, supplier_id, product_id, quantity) VALUES ($1, $2, $3, $4)',
      [id, b.supplierId, b.productId, b.quantity]);
  }

    @Put('orders/:orderId')
  async setStatus(@Param('id', ParseIntPipe) id: number, @Param('orderId', ParseIntPipe) orderId: number,
    @Body() b: { status: string }, @Headers('authorization') h?: string) {
    this.auth.verify(id, h);
    if (b.status !== 'CANCELLED') throw new BadRequestException('Orders are received from the Inbound tab. Here you can only cancel.');
    await this.query(
      `UPDATE supplier_order SET status = 'CANCELLED'
       WHERE order_id = $1 AND warehouse_id = $2 AND status = 'ORDERED' AND received_quantity = 0`,
      [orderId, id]);
  
  }
}