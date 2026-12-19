
import {
  Injectable,
  ConflictException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';

import { DatabaseService } from '../../database/database.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
  constructor(private databaseService: DatabaseService) {}

  // Get all users
  async findAll() {
    const result = await this.databaseService.getPool().query(
      `SELECT user_id, full_name, email, phone, status, created_at
       FROM app_user
       ORDER BY user_id ASC`,
    );

    return result.rows;
  }

  // Create a new user
  async createUser(createUserDto: CreateUserDto) {
    const {
      full_name,
      email,
      password,
      phone,
      role_id,
    } = createUserDto;

    if (!full_name || !email || !password || !role_id) {
      throw new BadRequestException('Required fields are missing.');
    }

    if (password.length < 8) {
      throw new BadRequestException(
        'Password must contain at least 8 characters.',
      );
    }

    const pool = this.databaseService.getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const roleResult = await client.query(
        'SELECT role_id FROM app_role WHERE role_id = $1',
        [role_id],
      );

      if (roleResult.rowCount === 0) {
        throw new BadRequestException('Invalid role ID.');
      }

      const passwordHash = await bcrypt.hash(password, 12);

      const userResult = await client.query(
        `INSERT INTO app_user
          (full_name, email, password_hash, phone)
         VALUES ($1, $2, $3, $4)
         RETURNING user_id, full_name, email, phone, status, created_at`,
        [full_name, email, passwordHash, phone || null],
      );

      const newUser = userResult.rows[0];

      await client.query(
        `INSERT INTO user_role (user_id, role_id)
         VALUES ($1, $2)`,
        [newUser.user_id, role_id],
      );

      await client.query('COMMIT');

      return {
        message: 'User created successfully.',
        user: newUser,
      };
    } catch (error) {
      await client.query('ROLLBACK');

      if (
        error instanceof Error &&
        'code' in error &&
        error.code === '23505'
      ) {
        throw new ConflictException('Email already exists.');
      }

      throw error;
    } finally {
      client.release();
    }
  }

  // Update an existing user
  async updateUser(
    userId: number,
    updateUserDto: UpdateUserDto,
  ) {
    const { full_name, email, phone } = updateUserDto;

    if (
      full_name === undefined &&
      email === undefined &&
      phone === undefined
    ) {
      throw new BadRequestException(
        'No fields provided for update.',
      );
    }

    if (
      (full_name !== undefined && !full_name.trim()) ||
      (email !== undefined && !email.trim())
    ) {
      throw new BadRequestException(
        'Name and email cannot be empty.',
      );
    }

    try {
      const result = await this.databaseService.getPool().query(
        `UPDATE app_user
         SET
           full_name = COALESCE($1, full_name),
           email = COALESCE($2, email),
           phone = COALESCE($3, phone)
         WHERE user_id = $4
         RETURNING user_id, full_name, email, phone, status, created_at`,
        [
          full_name ?? null,
          email ?? null,
          phone ?? null,
          userId,
        ],
      );

      if (result.rowCount === 0) {
        throw new NotFoundException('User not found.');
      }

      return {
        message: 'User updated successfully.',
        user: result.rows[0],
      };
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === '23505'
      ) {
        throw new ConflictException('Email already exists.');
      }

      throw error;
    }
  }

  // Deactivate an existing user
  async deactivateUser(userId: number) {
    const result = await this.databaseService.getPool().query(
      `UPDATE app_user
       SET status = 'INACTIVE'
       WHERE user_id = $1
       RETURNING user_id, full_name, email, status`,
      [userId],
    );

    if (result.rowCount === 0) {
      throw new NotFoundException('User not found.');
    }

    return {
      message: 'User deactivated successfully.',
      user: result.rows[0],
    };
  }

  // Reactivate an existing user
  async reactivateUser(userId: number) {
    const result = await this.databaseService.getPool().query(
      `UPDATE app_user
       SET status = 'ACTIVE'
       WHERE user_id = $1
       RETURNING user_id, full_name, email, status`,
      [userId],
    );

    if (result.rowCount === 0) {
      throw new NotFoundException('User not found.');
    }

    return {
      message: 'User reactivated successfully.',
      user: result.rows[0],
    };
  }

  // Get roles assigned to a user
  async getUserRoles(userId: number) {
    const pool = this.databaseService.getPool();

    const userResult = await pool.query(
      'SELECT user_id FROM app_user WHERE user_id = $1',
      [userId],
    );

    if (userResult.rowCount === 0) {
      throw new NotFoundException('User not found.');
    }

    const result = await pool.query(
      `SELECT ur.user_role_id, ur.user_id,
              r.role_id, r.role_name
       FROM user_role ur
       INNER JOIN app_role r
         ON ur.role_id = r.role_id
       WHERE ur.user_id = $1
       ORDER BY r.role_id ASC`,
      [userId],
    );

    return result.rows;
  }

  // Assign a role to a user
  async assignRole(userId: number, roleId: number) {
    const pool = this.databaseService.getPool();

    const userResult = await pool.query(
      'SELECT user_id FROM app_user WHERE user_id = $1',
      [userId],
    );

    if (userResult.rowCount === 0) {
      throw new NotFoundException('User not found.');
    }

    const roleResult = await pool.query(
      'SELECT role_id, role_name FROM app_role WHERE role_id = $1',
      [roleId],
    );

    if (roleResult.rowCount === 0) {
      throw new NotFoundException('Role not found.');
    }

    try {
      const result = await pool.query(
        `INSERT INTO user_role (user_id, role_id)
         VALUES ($1, $2)
         RETURNING user_role_id, user_id, role_id`,
        [userId, roleId],
      );

      return {
        message: 'Role assigned successfully.',
        assignment: {
          ...result.rows[0],
          role_name: roleResult.rows[0].role_name,
        },
      };
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === '23505'
      ) {
        throw new ConflictException(
          'This role is already assigned to the user.',
        );
      }

      throw error;
    }
  }

  // Remove a role from a user
  async removeRole(userId: number, roleId: number) {
    const pool = this.databaseService.getPool();

    const userResult = await pool.query(
      'SELECT user_id FROM app_user WHERE user_id = $1',
      [userId],
    );

    if (userResult.rowCount === 0) {
      throw new NotFoundException('User not found.');
    }

    const result = await pool.query(
      `DELETE FROM user_role
       WHERE user_id = $1 AND role_id = $2
       RETURNING user_role_id, user_id, role_id`,
      [userId, roleId],
    );

    if (result.rowCount === 0) {
      throw new NotFoundException(
        'This role is not assigned to the user.',
      );
    }

    return {
      message: 'Role removed successfully.',
      assignment: result.rows[0],
    };
  }
}
