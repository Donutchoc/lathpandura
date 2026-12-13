import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';

@Injectable()
export class WarehouseService {
  constructor(private readonly db: DatabaseService) {}

  private run(sql: string, params: unknown[] = []) {
    return this.db.getPool().query(sql, params);
  }

  async findAll() {
    const { rows } = await this.run(
      `SELECT w.warehouse_id AS id, w.warehouse_name AS name, w.address,
              COUNT(i.inventory_id)::int AS items,
              COUNT(i.inventory_id) FILTER (WHERE i.quantity_on_hand = 0)::int AS "outOfStock"
       FROM warehouse w
       LEFT JOIN inventory i ON i.warehouse_id = w.warehouse_id
       GROUP BY w.warehouse_id
       ORDER BY w.warehouse_id`,
    );
    return rows;
  }

  async create(name: string, address: string) {
    await this.run(
      'INSERT INTO warehouse (warehouse_name, address) VALUES ($1, $2)',
      [this.required(name), address],
    );
  }

  async update(id: number, name: string, address: string) {
    await this.run(
      'UPDATE warehouse SET warehouse_name = $1, address = $2 WHERE warehouse_id = $3',
      [this.required(name), address, id],
    );
  }

  async remove(id: number) {
    try {
      await this.run('DELETE FROM warehouse WHERE warehouse_id = $1', [id]);
    } catch (e) {
      if ((e as { code?: string }).code === '23503') {
        throw new ConflictException('This warehouse has records and cannot be deleted');
      }
      throw e;
    }
  }

  private required(name: string) {
    if (!name?.trim()) throw new BadRequestException('Name is required');
    return name.trim();
  }
}