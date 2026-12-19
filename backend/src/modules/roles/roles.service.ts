
import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import { DatabaseService } from '../../database/database.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';

@Injectable()
export class RolesService {
  constructor(private databaseService: DatabaseService) {}

  // Get all roles
  async findAll() {
    const result = await this.databaseService.getPool().query(
      `SELECT role_id, role_name
       FROM app_role
       ORDER BY role_id ASC`,
    );

    return result.rows;
  }

  // Get role by ID
  async findOne(roleId: number) {
    const result = await this.databaseService.getPool().query(
      `SELECT role_id, role_name
       FROM app_role
       WHERE role_id = $1`,
      [roleId],
    );

    if (result.rowCount === 0) {
      throw new NotFoundException('Role not found.');
    }

    return result.rows[0];
  }

  // Create a new role
  async createRole(createRoleDto: CreateRoleDto) {
    const roleName = createRoleDto.role_name?.trim();

    if (!roleName) {
      throw new BadRequestException('Role name is required.');
    }

    try {
      const result = await this.databaseService.getPool().query(
        `INSERT INTO app_role (role_name)
         VALUES ($1)
         RETURNING role_id, role_name`,
        [roleName],
      );

      return {
        message: 'Role created successfully.',
        role: result.rows[0],
      };
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === '23505'
      ) {
        throw new ConflictException('Role already exists.');
      }

      throw error;
    }
  }

  // Update an existing role
  async updateRole(
    roleId: number,
    updateRoleDto: UpdateRoleDto,
  ) {
    const roleName = updateRoleDto.role_name?.trim();

    if (!roleName) {
      throw new BadRequestException('Role name is required.');
    }

    try {
      const result = await this.databaseService.getPool().query(
        `UPDATE app_role
         SET role_name = $1
         WHERE role_id = $2
         RETURNING role_id, role_name`,
        [roleName, roleId],
      );

      if (result.rowCount === 0) {
        throw new NotFoundException('Role not found.');
      }

      return {
        message: 'Role updated successfully.',
        role: result.rows[0],
      };
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === '23505'
      ) {
        throw new ConflictException('Role already exists.');
      }

      throw error;
    }
  }

  // Delete a role
  async deleteRole(roleId: number) {
    try {
      const result = await this.databaseService.getPool().query(
        `DELETE FROM app_role
         WHERE role_id = $1
         RETURNING role_id, role_name`,
        [roleId],
      );

      if (result.rowCount === 0) {
        throw new NotFoundException('Role not found.');
      }

      return {
        message: 'Role deleted successfully.',
        role: result.rows[0],
      };
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === '23503'
      ) {
        throw new BadRequestException(
          'Cannot delete this role because it is assigned to users.',
        );
      }

      throw error;
    }
  }

  // Get permissions assigned to a role
  async getRolePermissions(roleId: number) {
    // Check whether role exists
    await this.findOne(roleId);

    const result = await this.databaseService.getPool().query(
      `SELECT
         p.permission_id,
         p.permission_name,
         p.description
       FROM role_permission rp
       INNER JOIN permission p
         ON rp.permission_id = p.permission_id
       WHERE rp.role_id = $1
       ORDER BY p.permission_id ASC`,
      [roleId],
    );

    return result.rows;
  }

  // Assign permission to a role
  async assignPermission(
    roleId: number,
    permissionId: number,
  ) {
    // Check whether role exists
    await this.findOne(roleId);

    // Check whether permission exists
    const permission = await this.databaseService.getPool().query(
      `SELECT permission_id, permission_name
       FROM permission
       WHERE permission_id = $1`,
      [permissionId],
    );

    if (permission.rowCount === 0) {
      throw new NotFoundException('Permission not found.');
    }

    try {
      const result = await this.databaseService.getPool().query(
        `INSERT INTO role_permission (role_id, permission_id)
         VALUES ($1, $2)
         RETURNING role_permission_id, role_id, permission_id`,
        [roleId, permissionId],
      );

      return {
        message: 'Permission assigned to role successfully.',
        assignment: result.rows[0],
      };
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === '23505'
      ) {
        throw new ConflictException(
          'Permission is already assigned to this role.',
        );
      }

      throw error;
    }
  }

  // Remove permission from a role
  async removePermission(
    roleId: number,
    permissionId: number,
  ) {
    const result = await this.databaseService.getPool().query(
      `DELETE FROM role_permission
       WHERE role_id = $1
       AND permission_id = $2
       RETURNING role_permission_id, role_id, permission_id`,
      [roleId, permissionId],
    );

    if (result.rowCount === 0) {
      throw new NotFoundException(
        'Permission assignment not found.',
      );
    }

    return {
      message: 'Permission removed from role successfully.',
      assignment: result.rows[0],
    };
  }
}
