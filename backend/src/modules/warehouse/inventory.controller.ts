
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Headers,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';

import { DatabaseService } from '../../database/database.service';
import { WarehouseAuthService } from './warehouse-auth.service';

interface ProductInput {
  name: string;
  brand: string;
  category: string;
  unit: string;
  price: string;
  openingStock: string;
}

interface PriceUpdateInput {
  price: string;
  comment: string;
}

interface StockUpdateInput {
  quantity: string;
  comment: string;
}

@Controller('warehouses/:id/inventory')
export class InventoryController {
  constructor(
    private readonly db: DatabaseService,
    private readonly auth: WarehouseAuthService,
  ) {}

  private async query(sql: string, params: unknown[] = []) {
    return (await this.db.getPool().query(sql, params)).rows;
  }

  // -----------------------------------------
  // GET INVENTORY
  // -----------------------------------------
  @Get()
  async list(
    @Param('id', ParseIntPipe) id: number,
    @Headers('authorization') h?: string,
  ) {
    this.auth.verify(id, h);

    return {
      products: await this.query(
        `SELECT
            p.product_id AS id,
            p.product_name AS name,
            b.brand_name AS brand,
            c.category_name AS category,
            p.unit,
            p.selling_price AS price,
            i.quantity_on_hand AS stock
         FROM product p
         JOIN brand b ON b.brand_id = p.brand_id
         JOIN product_category c ON c.category_id = p.category_id
         JOIN inventory i
           ON i.product_id = p.product_id
          AND i.warehouse_id = $1
         WHERE p.status = 'ACTIVE'
         ORDER BY p.product_name`,
        [id],
      ),

      brands: (
        await this.query(
          'SELECT brand_name AS name FROM brand ORDER BY brand_name',
        )
      ).map((r) => r.name),

      categories: (
        await this.query(
          'SELECT category_name AS name FROM product_category ORDER BY category_name',
        )
      ).map((r) => r.name),
    };
  }

  // -----------------------------------------
  // GET INVENTORY CHANGE HISTORY
  // -----------------------------------------
  @Get('history')
  async history(
    @Param('id', ParseIntPipe) id: number,
    @Headers('authorization') h?: string,
  ) {
    this.auth.verify(id, h);

    return await this.query(
      `SELECT
          l.change_id AS id,
          p.product_name AS product_name,
          l.change_type AS change_type,
          l.old_value AS old_value,
          l.new_value AS new_value,
          l.comment AS comment,
          l.changed_by AS changed_by,
          l.changed_at AS changed_at
       FROM inventory_change_log l
       JOIN product p
         ON p.product_id = l.product_id
       WHERE l.warehouse_id = $1
       ORDER BY l.changed_at DESC
       LIMIT 200`,
      [id],
    );
  }

  // -----------------------------------------
  // ADD PRODUCT
  // -----------------------------------------
  @Post('products')
  async addProduct(
    @Param('id', ParseIntPipe) id: number,
    @Body() b: ProductInput,
    @Headers('authorization') h?: string,
  ) {
    this.auth.verify(id, h);

    const name = b.name?.trim();
    const brand = b.brand?.trim();
    const category = b.category?.trim();
    const unit = b.unit?.trim();

    const price = Number(b.price);
    const opening = Number(b.openingStock || 0);

    if (!name || !brand || !category || !unit) {
      throw new BadRequestException(
        'Name, brand, category and unit are required',
      );
    }

    if (
      b.price === '' ||
      b.price == null ||
      !Number.isFinite(price) ||
      price < 0 ||
      !Number.isFinite(opening) ||
      !Number.isInteger(opening) ||
      opening < 0
    ) {
      throw new BadRequestException(
        'Price must be a valid non-negative number and opening stock must be a non-negative integer',
      );
    }

    const [existing] = await this.query(
      'SELECT product_id FROM product WHERE lower(product_name) = lower($1)',
      [name],
    );

    let productId: string | number;

    if (existing) {
      productId = existing.product_id;
    } else {
      const [{ brand_id }] = await this.query(
        `INSERT INTO brand (brand_name)
         VALUES ($1)
         ON CONFLICT (brand_name)
         DO UPDATE SET brand_name = EXCLUDED.brand_name
         RETURNING brand_id`,
        [brand],
      );

      const [{ category_id }] = await this.query(
        `INSERT INTO product_category (category_name)
         VALUES ($1)
         ON CONFLICT (category_name)
         DO UPDATE SET category_name = EXCLUDED.category_name
         RETURNING category_id`,
        [category],
      );

      const [row] = await this.query(
        `INSERT INTO product
           (category_id, brand_id, product_name, unit, selling_price)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING product_id`,
        [category_id, brand_id, name, unit, price],
      );

      productId = row.product_id;
    }

    const linked = await this.query(
      `SELECT 1
       FROM inventory
       WHERE warehouse_id = $1
         AND product_id = $2`,
      [id, productId],
    );

    if (linked.length) {
      throw new ConflictException(
        'This product is already in this warehouse',
      );
    }

    await this.setStock(id, productId, opening);

    return {
      message: 'Product added successfully',
    };
  }

  // -----------------------------------------
  // UPDATE PRODUCT PRICE
  // Comment required.
  // Prevent duplicate history for unchanged value.
  // -----------------------------------------
  @Put('products/:productId/price')
  async updatePrice(
    @Param('id', ParseIntPipe) id: number,
    @Param('productId', ParseIntPipe) productId: number,
    @Body() b: PriceUpdateInput,
    @Headers('authorization') h?: string,
  ) {
    this.auth.verify(id, h);

    const price = Number(b.price);
    const comment = b.comment?.trim();

    if (
      b.price === '' ||
      b.price == null ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      throw new BadRequestException(
        'Price must be a valid number greater than or equal to 0',
      );
    }

    if (!comment) {
      throw new BadRequestException(
        'Comment is required when changing product price',
      );
    }

    const newPrice = Number(price.toFixed(2));

    const pool = this.db.getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      // Lock the product row before reading the current price.
      const result = await client.query(
        `SELECT p.selling_price AS old_price
         FROM product p
         JOIN inventory i ON i.product_id = p.product_id
         WHERE p.product_id = $1
           AND i.warehouse_id = $2
         FOR UPDATE OF p`,
        [productId, id],
      );

      if (result.rows.length === 0) {
        throw new NotFoundException(
          'Product not found in this warehouse',
        );
      }

      const oldPrice = Number(result.rows[0].old_price);

      // No update or history record if price is already saved.
      if (oldPrice === newPrice) {
        await client.query('COMMIT');

        return {
          message: 'Price is already up to date. No duplicate history created.',
          oldPrice,
          newPrice,
          unchanged: true,
        };
      }

      await client.query(
        `UPDATE product
         SET selling_price = $1
         WHERE product_id = $2`,
        [newPrice, productId],
      );

      // Save price change and its reason.
      await client.query(
        `INSERT INTO inventory_change_log
          (warehouse_id, product_id, change_type,
           old_value, new_value, comment, changed_by)
         VALUES ($1, $2, 'PRICE', $3, $4, $5, $6)`,
        [
          id,
          productId,
          oldPrice,
          newPrice,
          comment,
          'warehouse-user',
        ],
      );

      await client.query('COMMIT');

      return {
        message: 'Price updated successfully',
        oldPrice,
        newPrice,
        comment,
        unchanged: false,
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  // -----------------------------------------
  // UPDATE STOCK
  // Stock must be a non-negative integer.
  // Comment required.
  // Prevent duplicate history for unchanged value.
  // -----------------------------------------
  @Put('stock/:productId')
  async updateStock(
    @Param('id', ParseIntPipe) id: number,
    @Param('productId', ParseIntPipe) productId: number,
    @Body() b: StockUpdateInput,
    @Headers('authorization') h?: string,
  ) {
    this.auth.verify(id, h);

    const quantity = Number(b.quantity);
    const comment = b.comment?.trim();

    if (
      b.quantity === '' ||
      b.quantity == null ||
      !Number.isFinite(quantity) ||
      !Number.isInteger(quantity) ||
      quantity < 0
    ) {
      throw new BadRequestException(
        'Stock quantity must be a non-negative integer. Decimal values are not allowed.',
      );
    }

    if (!comment) {
      throw new BadRequestException(
        'Comment is required when changing stock quantity',
      );
    }

    const pool = this.db.getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      // Lock inventory row to prevent concurrent duplicate updates.
      const result = await client.query(
        `SELECT quantity_on_hand AS old_quantity
         FROM inventory
         WHERE warehouse_id = $1
           AND product_id = $2
         FOR UPDATE`,
        [id, productId],
      );

      if (result.rows.length === 0) {
        throw new NotFoundException(
          'Product not found in this warehouse',
        );
      }

      const oldQuantity = Number(result.rows[0].old_quantity);

      // No update or history record if quantity is already saved.
      if (oldQuantity === quantity) {
        await client.query('COMMIT');

        return {
          message: 'Stock is already up to date. No duplicate history created.',
          oldQuantity,
          newQuantity: quantity,
          unchanged: true,
        };
      }

      await client.query(
        `UPDATE inventory
         SET quantity_on_hand = $1,
             updated_at = NOW()
         WHERE warehouse_id = $2
           AND product_id = $3`,
        [quantity, id, productId],
      );

      // Save stock change and its reason.
      await client.query(
        `INSERT INTO inventory_change_log
          (warehouse_id, product_id, change_type,
           old_value, new_value, comment, changed_by)
         VALUES ($1, $2, 'STOCK', $3, $4, $5, $6)`,
        [
          id,
          productId,
          oldQuantity,
          quantity,
          comment,
          'warehouse-user',
        ],
      );

      await client.query('COMMIT');

      return {
        message: 'Stock updated successfully',
        oldQuantity,
        newQuantity: quantity,
        comment,
        unchanged: false,
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  // -----------------------------------------
  // SET STOCK
  // Used when adding a product initially.
  // -----------------------------------------
  private setStock(
    warehouseId: number,
    productId: string | number,
    quantity: number,
  ) {
    return this.query(
      `INSERT INTO inventory
         (warehouse_id, product_id, quantity_on_hand)
       VALUES ($1, $2, $3)
       ON CONFLICT (warehouse_id, product_id)
       DO UPDATE SET
         quantity_on_hand = EXCLUDED.quantity_on_hand,
         updated_at = NOW()`,
      [warehouseId, productId, quantity],
    );
  }
}
