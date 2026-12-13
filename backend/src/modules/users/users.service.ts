
import {
  Injectable,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';

import { DatabaseService } from '../../database/database.service';
import { CreateUserDto } from './dto/create-user.dto';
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

      // Check whether role exists
      const roleResult = await client.query(
        'SELECT role_id FROM app_role WHERE role_id = $1',
        [role_id],
      );

      if (roleResult.rowCount === 0) {
        throw new BadRequestException('Invalid role ID.');
      }

      // Hash password
      const passwordHash = await bcrypt.hash(password, 12);

      // Insert user
      const userResult = await client.query(
        `INSERT INTO app_user
          (full_name, email, password_hash, phone)
         VALUES ($1, $2, $3, $4)
         RETURNING user_id, full_name, email, phone, status, created_at`,
        [full_name, email, passwordHash, phone || null],
      );

      const newUser = userResult.rows[0];

      // Assign role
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
}
