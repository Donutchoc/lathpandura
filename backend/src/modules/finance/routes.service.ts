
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
    const name = routeName?.trim();

    if (!name) {
      throw new BadRequestException('Route name is required');
    }

    try {
      const { rows } = await this.pool.query(
        'INSERT INTO route (route_name) VALUES ($1) RETURNING *',
        [name],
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
    const name = areaName?.trim();

    if (!name) {
      throw new BadRequestException('Area name is required');
    }

    const route = await this.pool.query(
      'SELECT 1 FROM route WHERE route_id = $1',
      [routeId],
    );

    if (!route.rowCount) {
      throw new NotFoundException('Route not found');
    }

    try {
      const { rows } = await this.pool.query(
        `INSERT INTO area (route_id, area_name)
         VALUES ($1, $2)
         RETURNING *`,
        [routeId, name],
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
      SELECT
        r.route_id,
        r.route_name,
        COALESCE(
          (
            SELECT json_agg(
              json_build_object(
                'area_id', a.area_id,
                'area_name', a.area_name
              )
              ORDER BY a.area_name
            )
            FROM area a
            WHERE a.route_id = r.route_id
          ),
          '[]'::json
        ) AS area,
        ra.sales_rep_id,
        u.full_name AS sales_rep_name,
        u.status AS sales_rep_status,
        ra.route_assignment_id,
        ra.assigned_from
      FROM route r
      LEFT JOIN route_assignment ra
        ON ra.route_id = r.route_id
        AND ra.assigned_to IS NULL
      LEFT JOIN app_user u
        ON u.user_id = ra.sales_rep_id
      ORDER BY r.route_name
    `);

    return rows;
  }

  async findSalesReps() {
    const { rows } = await this.pool.query(`
      SELECT
        u.user_id,
        u.full_name,
        u.email,
        u.status
      FROM app_user u
      JOIN user_role ur ON ur.user_id = u.user_id
      JOIN app_role r ON r.role_id = ur.role_id
      WHERE r.role_name = 'SALES_REP'
        AND u.status IN ('ACTIVE', 'INACTIVE')
      ORDER BY u.full_name
    `);

    return rows;
  }

  async findAssignmentHistory() {
    const { rows } = await this.pool.query(`
      SELECT
        ra.route_assignment_id,
        r.route_id,
        r.route_name,
        u.user_id AS sales_rep_id,
        u.full_name AS sales_rep_name,
        ra.assigned_from,
        ra.assigned_to,
        CASE
          WHEN ra.assigned_to IS NULL THEN 'CURRENT'
          ELSE 'COMPLETED'
        END AS assignment_status
      FROM route_assignment ra
      JOIN route r
        ON r.route_id = ra.route_id
      JOIN app_user u
        ON u.user_id = ra.sales_rep_id
      ORDER BY
        ra.assigned_from DESC,
        ra.route_assignment_id DESC
    `);

    return rows;
  }

  async assignRoute(
    routeId: number,
    salesRepId: number,
    assignedFrom: string,
  ) {
    if (!assignedFrom) {
      throw new BadRequestException('Assignment date is required');
    }

    try {
      const { rows } = await this.pool.query(
        'SELECT assign_route($1, $2, $3) AS route_assignment_id',
        [routeId, salesRepId, assignedFrom],
      );

      return {
        message: 'Sales Rep successfully assigned to the route',
        routeAssignmentId: rows[0].route_assignment_id,
      };
    } catch (e: any) {
      if (e.code === '23503') {
        throw new NotFoundException('Route or Sales Rep not found');
      }

      throw new BadRequestException(e.message);
    }
  }

  async unassignRoute(routeId: number, assignedTo: string) {
    if (!assignedTo) {
      throw new BadRequestException('Unassignment date is required');
    }

    try {
      const { rows } = await this.pool.query(
        'SELECT unassign_route($1, $2) AS affected_assignments',
        [routeId, assignedTo],
      );

      return {
        message: 'Sales Rep successfully unassigned from the route',
        affectedAssignments: rows[0].affected_assignments,
      };
    } catch (e: any) {
      if (e.code === '23503') {
        throw new NotFoundException('Route not found');
      }

      throw new BadRequestException(e.message);
    }
  }

  
async findSalesRepOverview() {
  const { rows } = await this.pool.query(`
    SELECT
      u.user_id,
      u.full_name,
      u.email,
      u.phone,
      u.status,
      COALESCE(
        JSON_AGG(
          JSON_BUILD_OBJECT(
            'route_id', r.route_id,
            'route_name', r.route_name,
            'assigned_from', ra.assigned_from
          )
          ORDER BY r.route_name
        ) FILTER (WHERE r.route_id IS NOT NULL),
        '[]'::json
      ) AS assigned_routes
    FROM app_user u
    JOIN user_role ur
      ON ur.user_id = u.user_id
    JOIN app_role ar
      ON ar.role_id = ur.role_id
    LEFT JOIN route_assignment ra
      ON ra.sales_rep_id = u.user_id
      AND ra.assigned_to IS NULL
    LEFT JOIN route r
      ON r.route_id = ra.route_id
    WHERE ar.role_name = 'SALES_REP'
    GROUP BY
      u.user_id,
      u.full_name,
      u.email,
      u.phone,
      u.status
    ORDER BY u.full_name ASC
  `);

  return rows;
}

}
