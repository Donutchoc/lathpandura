import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { DatabaseService } from '../../database/database.service';

const LOW_STOCK_LIMIT = 10;

export interface NewManagerInput {
  name?: string;
  phone?: string;
  email?: string;
}

export interface WarehouseInput {
  name: string;
  address?: string;
  managerId?: string | number | null;
  newManager?: NewManagerInput | null;
}

@Injectable()
export class WarehouseService {
  constructor(private readonly db: DatabaseService) {}

  private run(sql: string, params: unknown[] = []) {
    return this.db.getPool().query(sql, params);
  }

  async findAll() {
    const { rows } = await this.run(
      `SELECT w.warehouse_id AS id, w.warehouse_name AS name, w.address,
              m.manager_id AS "managerId", m.manager_name AS "managerName", m.phone AS "managerPhone", m.email AS "managerEmail",
              COUNT(i.inventory_id)::int AS items,
              COUNT(i.inventory_id) FILTER (WHERE i.quantity_on_hand <= 0)::int AS "outOfStock",
              COUNT(i.inventory_id) FILTER (WHERE i.quantity_on_hand > 0 AND i.quantity_on_hand < $1)::int AS "lowStock"
       FROM warehouse w
       LEFT JOIN warehouse_manager wm ON wm.warehouse_id = w.warehouse_id
       LEFT JOIN manager m ON m.manager_id = wm.manager_id
       LEFT JOIN inventory i ON i.warehouse_id = w.warehouse_id
       GROUP BY w.warehouse_id, m.manager_id
       ORDER BY w.warehouse_id`,
      [LOW_STOCK_LIMIT],
    );
    return rows;
  }

  async findManagers() {
    const { rows } = await this.run(
      `SELECT manager_id AS id, manager_name AS name, phone, email FROM manager ORDER BY manager_name`,
    );
    return rows;
  }

  async findStock(id: number) {
    const { rows } = await this.run(
      `SELECT p.product_id AS id, p.product_name AS product, b.brand_name AS brand, p.unit,
              i.quantity_on_hand::float AS quantity
       FROM inventory i
       JOIN product p ON p.product_id = i.product_id
       JOIN brand b ON b.brand_id = p.brand_id
       WHERE i.warehouse_id = $1 AND p.status = 'ACTIVE'
       ORDER BY i.quantity_on_hand, p.product_name`,
      [id],
    );
    return rows;
  }

  async create(input: WarehouseInput) {
    const v = this.validate(input);
    await this.inTransaction(async (db) => {
      const { rows } = await db.query(
        'INSERT INTO warehouse (warehouse_name, address) VALUES ($1, $2) RETURNING warehouse_id',
        [v.name, v.address],
      );
      await this.saveManager(db, rows[0].warehouse_id, v);
    });
  }

  async update(id: number, input: WarehouseInput) {
    const v = this.validate(input);
    await this.inTransaction(async (db) => {
      const result = await db.query(
        'UPDATE warehouse SET warehouse_name = $1, address = $2 WHERE warehouse_id = $3',
        [v.name, v.address, id],
      );
      if (!result.rowCount) throw new NotFoundException('Warehouse not found');
      await this.saveManager(db, id, v);
    });
  }

    async remove(id: number) {
    const client = await this.db.getPool().connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock($1)', [id]);

      const blockers = await this.deleteBlockers(client, id);
      if (blockers.length) {
        throw new ConflictException(`Settle this first: ${blockers.join('; ')}.`);
      }

      await client.query('DELETE FROM inventory WHERE warehouse_id = $1', [id]);
      const result = await client.query('DELETE FROM warehouse WHERE warehouse_id = $1', [id]);
      if (!result.rowCount) throw new NotFoundException('Warehouse not found');
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      if ((e as { code?: string }).code === '23503') {
        throw new ConflictException(
          'This warehouse already has receipts, stock movements or requests on record, so it cannot be deleted.',
        );
      }
      throw e;
    } finally {
      client.release();
    }
  }

  private async deleteBlockers(db: PoolClient, id: number) {
    const count = async (sql: string) => (await db.query(sql, [id])).rows[0].n as number;
    const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

    const stocked = await count(
      'SELECT COUNT(*)::int AS n FROM inventory WHERE warehouse_id = $1 AND quantity_on_hand > 0');
    const orders = await count(
      `SELECT COUNT(*)::int AS n FROM supplier_order WHERE warehouse_id = $1 AND status = 'ORDERED'`);
    const requests = await count(
      `SELECT COUNT(*)::int AS n FROM stock_request
       WHERE warehouse_id = $1 AND status IN ('PENDING', 'ARRANGING', 'DATE_PROPOSED', 'APPROVED')`);

    const blockers: string[] = [];
    if (stocked) blockers.push(`${plural(stocked, 'product')} still in stock`);
    if (orders) blockers.push(`${plural(orders, 'supplier order')} still open`);
    if (requests) blockers.push(`${plural(requests, 'stock request')} still open`);
    return blockers;
  }

    private async saveManager(db: PoolClient, warehouseId: number, v: ReturnType<WarehouseService['validate']>) {
    let managerId = v.managerId;
    if (!managerId && v.newManager) {
      managerId = await this.findOrCreateManager(db, v.newManager);
    } else if (managerId) {
      const { rowCount } = await db.query('SELECT 1 FROM manager WHERE manager_id = $1', [managerId]);
      if (!rowCount) throw new BadRequestException('The selected manager was not found');
    }
    if (!managerId) {
      await db.query('DELETE FROM warehouse_manager WHERE warehouse_id = $1', [warehouseId]);
      return;
    }
    await db.query(
      `INSERT INTO warehouse_manager (warehouse_id, manager_id) VALUES ($1, $2)
       ON CONFLICT (warehouse_id) DO UPDATE SET manager_id = EXCLUDED.manager_id, assigned_at = NOW()`,
      [warehouseId, managerId],
    );
  }

  // Re-use a manager with the same name and phone instead of creating a duplicate.
  private async findOrCreateManager(db: PoolClient, m: { name: string; phone: string | null; email: string | null }) {
    await db.query(`SELECT pg_advisory_xact_lock(hashtext('manager'))`);
    const existing = await db.query(
      `SELECT manager_id FROM manager
       WHERE lower(manager_name) = lower($1) AND COALESCE(phone, '') = COALESCE($2, '') LIMIT 1`,
      [m.name, m.phone],
    );
    if (existing.rows[0]) return existing.rows[0].manager_id;
    const { rows } = await db.query(
      'INSERT INTO manager (manager_name, phone, email) VALUES ($1, $2, $3) RETURNING manager_id',
      [m.name, m.phone, m.email],
    );
    return rows[0].manager_id;
  }

  private async inTransaction(work: (db: PoolClient) => Promise<void>) {
    const client = await this.db.getPool().connect();
    try {
      await client.query('BEGIN');
      await work(client);
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  private validate(input: WarehouseInput) {
    const name = input.name?.trim();
    if (!name) throw new BadRequestException('Name is required');
    const managerId = input.managerId ? Number(input.managerId) : null;
    if (managerId !== null && !Number.isInteger(managerId)) throw new BadRequestException('Invalid manager');

    let newManager: { name: string; phone: string | null; email: string | null } | null = null;
    if (!managerId && input.newManager) {
      const managerName = input.newManager.name?.trim();
      const phone = input.newManager.phone?.trim() || null;
      const email = input.newManager.email?.trim() || null;
      if (!managerName) throw new BadRequestException('Enter the new manager name');
      if (phone && !/^[0-9+\-\s()]{7,20}$/.test(phone)) throw new BadRequestException('Enter a valid manager phone number');
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BadRequestException('Enter a valid manager email');
      newManager = { name: managerName, phone, email };
    }
    return { name, address: input.address?.trim() || null, managerId, newManager };
  }
}