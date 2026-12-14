import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';

@Injectable()
export class RoutesService {
  constructor(private readonly db: DatabaseService) {}

  private get pool() {
    return this.db.getPool();
  }

  async createRoute(routeName: string) {
    try {
      const { rows } = await this.pool.query(
        'INSERT INTO route (route_name) VALUES ($1) RETURNING *',
        [routeName],
      );
      return rows[0];
    } catch (e: any) {
      if (e.code === '23505') {
        throw new ConflictException('Route name already exists');
      }
      throw e;
    }
  }

  async addArea(routeId: number, areaName: string) {
    const route = await this.pool.query(
      'SELECT 1 FROM route WHERE route_id = $1',
      [routeId],
    );
    if (!route.rowCount) throw new NotFoundException('Route not found');

    try {
      const { rows } = await this.pool.query(
        'INSERT INTO area (route_id, area_name) VALUES ($1, $2) RETURNING *',
        [routeId, areaName],
      );
      return rows[0];
    } catch (e: any) {
      if (e.code === '23505') {
        throw new ConflictException('Area already exists in this route');
      }
      throw e;
    }
  }

  async findAllRoutes() {
    const { rows } = await this.pool.query(`
      SELECT r.route_id,
             r.route_name,
             COALESCE((
               SELECT json_agg(
                        json_build_object('area_id', a.area_id, 'area_name', a.area_name)
                        ORDER BY a.area_name)
               FROM area a
               WHERE a.route_id = r.route_id
             ), '[]') AS area,
             ra.sales_rep_id,
             u.full_name AS sales_rep_name
      FROM route r
      LEFT JOIN route_assignment ra
             ON ra.route_id = r.route_id AND ra.assigned_to IS NULL
      LEFT JOIN app_user u ON u.user_id = ra.sales_rep_id
      ORDER BY r.route_name
    `);
    return rows;
  }

  async findSalesReps() {
    const { rows } = await this.pool.query(`
      SELECT u.user_id, u.full_name
      FROM app_user u
      JOIN user_role ur ON ur.user_id = u.user_id
      JOIN app_role r ON r.role_id = ur.role_id
      WHERE r.role_name = 'SALES_REP' AND u.status = 'ACTIVE'
      ORDER BY u.full_name
    `);
    return rows;
  }

  async assignRoute(routeId: number, salesRepId: number, assignedFrom: string) {
    try {
      const { rows } = await this.pool.query(
        'SELECT assign_route($1, $2, $3) AS route_assignment_id',
        [routeId, salesRepId, assignedFrom],
      );
      return rows[0];
    } catch (e: any) {
      if (e.code === '23503') {
        throw new NotFoundException('Route or sales rep not found');
      }
      throw new BadRequestException(e.message);
    }
  }
}