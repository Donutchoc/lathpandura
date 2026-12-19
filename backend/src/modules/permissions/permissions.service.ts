
import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import { DatabaseService } from '../../database/database.service';
import { CreatePermissionDto } from './dto/create-permission.dto';
import { UpdatePermissionDto } from './dto/update-permission.dto';

@Injectable()
export class PermissionsService {
  constructor(private databaseService: DatabaseService) {}

  // Get all permissions
  async findAll() {
    const result = await this.databaseService.getPool().query(
      `SELECT permission_id, permission_name, description
       FROM permission
       ORDER BY permission_id ASC`,
    );

    return result.rows;
  }

  // Get one permission
  async findOne(permissionId: number) {
    const result = await this.databaseService.getPool().query(
      `SELECT permission_id, permission_name, description
       FROM permission
       WHERE permission_id = $1`,
      [permissionId],
    );

    if (result.rowCount === 0) {
      throw new NotFoundException('Permission not found.');
    }

    return result.rows[0];
  }

  // Create a permission
  async createPermission(createPermissionDto: CreatePermissionDto) {
    const permissionName =
      createPermissionDto.permission_name?.trim();

    const description =
      createPermissionDto.description?.trim() || null;

    if (!permissionName) {
      throw new BadRequestException(
        'Permission name is required.',
      );
    }

    try {
      const result = await this.databaseService.getPool().query(
        `INSERT INTO permission (permission_name, description)
         VALUES ($1, $2)
         RETURNING permission_id, permission_name, description`,
        [permissionName, description],
      );

      return {
        message: 'Permission created successfully.',
        permission: result.rows[0],
      };
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === '23505'
      ) {
        throw new ConflictException(
          'Permission already exists.',
        );
      }

      throw error;
    }
  }

  // Update a permission
  async updatePermission(
    permissionId: number,
    updatePermissionDto: UpdatePermissionDto,
  ) {
    const { permission_name, description } =
      updatePermissionDto;

    if (
      permission_name === undefined &&
      description === undefined
    ) {
      throw new BadRequestException(
        'No fields provided for update.',
      );
    }

    if (
      permission_name !== undefined &&
      !permission_name.trim()
    ) {
      throw new BadRequestException(
        'Permission name cannot be empty.',
      );
    }

    try {
      const result = await this.databaseService.getPool().query(
        `UPDATE permission
         SET
           permission_name = COALESCE($1, permission_name),
           description = COALESCE($2, description)
         WHERE permission_id = $3
         RETURNING permission_id, permission_name, description`,
        [
          permission_name?.trim() ?? null,
          description?.trim() ?? null,
          permissionId,
        ],
      );

      if (result.rowCount === 0) {
        throw new NotFoundException(
          'Permission not found.',
        );
      }

      return {
        message: 'Permission updated successfully.',
        permission: result.rows[0],
      };
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === '23505'
      ) {
        throw new ConflictException(
          'Permission already exists.',
        );
      }

      throw error;
    }
  }

  // Delete a permission
  async deletePermission(permissionId: number) {
    const result = await this.databaseService.getPool().query(
      `DELETE FROM permission
       WHERE permission_id = $1
       RETURNING permission_id, permission_name`,
      [permissionId],
    );

    if (result.rowCount === 0) {
      throw new NotFoundException(
        'Permission not found.',
      );
    }

    return {
      message: 'Permission deleted successfully.',
      permission: result.rows[0],
    };
  }
}
