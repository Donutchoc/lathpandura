
import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';

@Injectable()
export class DashboardService {
  constructor(
    private databaseService: DatabaseService,
  ) {}

  // Dashboard statistics
  async getStatistics() {
    const pool = this.databaseService.getPool();

    const [
      usersResult,
      activeUsersResult,
      rolesResult,
      permissionsResult,
    ] = await Promise.all([
      pool.query(
        `SELECT COUNT(*)::int AS total_users
         FROM app_user`,
      ),

      pool.query(
        `SELECT COUNT(*)::int AS active_users
         FROM app_user
         WHERE status = 'ACTIVE'`,
      ),

      pool.query(
        `SELECT COUNT(*)::int AS total_roles
         FROM app_role`,
      ),

      pool.query(
        `SELECT COUNT(*)::int AS total_permissions
         FROM permission`,
      ),
    ]);

    return {
      totalUsers: usersResult.rows[0].total_users,
      activeUsers: activeUsersResult.rows[0].active_users,
      totalRoles: rolesResult.rows[0].total_roles,
      totalPermissions: permissionsResult.rows[0].total_permissions,
    };
  }

  // Recent system activities
  async getRecentActivities() {
    const pool = this.databaseService.getPool();

    const result = await pool.query(
      `SELECT
          audit_id AS "auditId",
          actor_user_id AS "actorUserId",
          COALESCE(actor_name, 'Unknown') AS "actorName",
          action,
          entity_type AS "entityType",
          entity_id AS "entityId",
          entity_label AS "entityLabel",
          details,
          created_at AS "createdAt"
       FROM audit_log
       ORDER BY created_at DESC
       LIMIT 10`,
    );

    return {
      total: result.rows.length,
      activities: result.rows,
    };
  }

  // Login history
  async getLoginHistory() {
    const pool = this.databaseService.getPool();

    const result = await pool.query(
      `SELECT
          audit_id AS "auditId",
          actor_user_id AS "userId",
          COALESCE(actor_name, 'Unknown') AS "userName",
          entity_label AS email,
          action,
          created_at AS "loginTime"
       FROM audit_log
       WHERE entity_type = 'AUTHENTICATION'
         AND action IN (
           'LOGIN_SUCCESS',
           'LOGIN_FAILED',
           'LOGOUT'
         )
       ORDER BY created_at DESC
       LIMIT 50`,
    );

    return {
      total: result.rows.length,
      history: result.rows,
    };
  }

  // Currently active sessions
  async getActiveSessions() {
    const pool = this.databaseService.getPool();

    const result = await pool.query(
      `SELECT
          s.session_id AS "sessionId",
          u.user_id AS "userId",
          u.full_name AS "fullName",
          u.email,
          s.login_at AS "loginAt",
          s.expires_at AS "expiresAt",
          COALESCE(
            ARRAY_AGG(DISTINCT r.role_name)
              FILTER (WHERE r.role_name IS NOT NULL),
            ARRAY[]::text[]
          ) AS roles
       FROM user_session s
       JOIN app_user u
         ON s.user_id = u.user_id
       LEFT JOIN user_role ur
         ON u.user_id = ur.user_id
       LEFT JOIN app_role r
         ON ur.role_id = r.role_id
       WHERE s.is_active = TRUE
         AND s.expires_at > CURRENT_TIMESTAMP
       GROUP BY
          s.session_id,
          u.user_id,
          u.full_name,
          u.email,
          s.login_at,
          s.expires_at
       ORDER BY s.login_at DESC`,
    );

    return {
      total: result.rows.length,
      sessions: result.rows,
    };
  }
}
