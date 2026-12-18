import { BadRequestException, Body, ConflictException, Controller, Get, Headers, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { WarehouseAuthService } from './warehouse-auth.service';

interface ProductInput {
  name: string; brand: string; category: string; unit: string; price: string; openingStock: string;
}

@Controller('warehouses/:id/inventory')
export class InventoryController {
  constructor(private readonly db: DatabaseService, private readonly auth: WarehouseAuthService) {}

  private async query(sql: string, params: unknown[] = []) {
    return (await this.db.getPool().query(sql, params)).rows;
  }

  @Get()
  async list(@Param('id', ParseIntPipe) id: number, @Headers('authorization') h?: string) {
    this.auth.verify(id, h);
    return {
      products: await this.query(
        `SELECT p.product_id AS id, p.product_name AS name, b.brand_name AS brand,
                c.category_name AS category, p.unit, p.selling_price AS price,
                i.quantity_on_hand AS stock
         FROM product p
         JOIN brand b ON b.brand_id = p.brand_id
         JOIN product_category c ON c.category_id = p.category_id
         JOIN inventory i ON i.product_id = p.product_id AND i.warehouse_id = $1
         WHERE p.status = 'ACTIVE' ORDER BY p.product_name`, [id]),
      brands: (await this.query('SELECT brand_name AS name FROM brand ORDER BY brand_name')).map((r) => r.name),
      categories: (await this.query('SELECT category_name AS name FROM product_category ORDER BY category_name')).map((r) => r.name),
    };
  }

  @Post('products')
  async addProduct(@Param('id', ParseIntPipe) id: number, @Body() b: ProductInput,
    @Headers('authorization') h?: string) {
    this.auth.verify(id, h);
    const name = b.name?.trim();
    const brand = b.brand?.trim();
    const category = b.category?.trim();
    const unit = b.unit?.trim();
    const price = Number(b.price);
    const opening = Number(b.openingStock || 0);
    if (!name || !brand || !category || !unit) throw new BadRequestException('Name, brand, category and unit are required');
    if (!(price >= 0) || !(opening >= 0)) throw new BadRequestException('Price and stock cannot be negative');

    const [existing] = await this.query(
      'SELECT product_id FROM product WHERE lower(product_name) = lower($1)', [name]);
    let productId: string | number;
    if (existing) {
      productId = existing.product_id;
    } else {
      const [{ brand_id }] = await this.query(
        `INSERT INTO brand (brand_name) VALUES ($1)
         ON CONFLICT (brand_name) DO UPDATE SET brand_name = EXCLUDED.brand_name RETURNING brand_id`, [brand]);
      const [{ category_id }] = await this.query(
        `INSERT INTO product_category (category_name) VALUES ($1)
         ON CONFLICT (category_name) DO UPDATE SET category_name = EXCLUDED.category_name RETURNING category_id`, [category]);
      const [row] = await this.query(
        `INSERT INTO product (category_id, brand_id, product_name, unit, selling_price)
         VALUES ($1, $2, $3, $4, $5) RETURNING product_id`, [category_id, brand_id, name, unit, price]);
      productId = row.product_id;
    }

    const linked = await this.query(
      'SELECT 1 FROM inventory WHERE warehouse_id = $1 AND product_id = $2', [id, productId]);
    if (linked.length) throw new ConflictException('This product is already in this warehouse');
    await this.setStock(id, productId, opening);
  }

  @Put('stock/:productId')
  async updateStock(@Param('id', ParseIntPipe) id: number, @Param('productId', ParseIntPipe) productId: number,
    @Body() b: { quantity: string }, @Headers('authorization') h?: string) {
    this.auth.verify(id, h);
    const quantity = Number(b.quantity);
    if (b.quantity === '' || !(quantity >= 0)) throw new BadRequestException('Quantity must be 0 or more');
    await this.setStock(id, productId, quantity);
  }

  private setStock(warehouseId: number, productId: string | number, quantity: number) {
    return this.query(
      `INSERT INTO inventory (warehouse_id, product_id, quantity_on_hand) VALUES ($1, $2, $3)
       ON CONFLICT (warehouse_id, product_id)
       DO UPDATE SET quantity_on_hand = EXCLUDED.quantity_on_hand, updated_at = NOW()`,
      [warehouseId, productId, quantity]);
  }
}