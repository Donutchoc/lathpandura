
import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { JwtService } from '@nestjs/jwt';
import { DatabaseService } from '../../database/database.service';
import { LoginDto } from './dto/login.dto';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';

@Injectable()
export class AuthService {
  constructor(
    private databaseService: DatabaseService,
    private jwtService: JwtService,
  ) {}

  // Save authentication activity
  private async logActivity(
    userId: number | null,
    actorName: string,
    action: string,
    email: string,
  ) {
    await this.databaseService.getPool().query(
      `INSERT INTO audit_log
       (actor_user_id, actor_name, action, entity_type,
        entity_id, entity_label, details)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        userId,
        actorName,
        action,
        'AUTHENTICATION',
        userId ? String(userId) : null,
        email,
        JSON.stringify({ email }),
      ],
    );
  }

  // Login
  async login(loginDto: LoginDto) {
    const { email, password } = loginDto;
    const pool = this.databaseService.getPool();

    const result = await pool.query(
      `SELECT user_id, full_name, email, password_hash, status
       FROM app_user
       WHERE email = $1`,
      [email],
    );

    const user = result.rows[0];

    if (!user || user.status !== 'ACTIVE') {
      await this.logActivity(
        user?.user_id ?? null,
        user?.full_name ?? 'UNKNOWN',
        'LOGIN_FAILED',
        email,
      );

      throw new UnauthorizedException(
        'Invalid email or password',
      );
    }

    const hash = user.password_hash;

    if (
      typeof hash !== 'string' ||
      !/^\$2[aby]\$/.test(hash)
    ) {
      await this.logActivity(
        user.user_id,
        user.full_name,
        'LOGIN_FAILED',
        email,
      );

      throw new UnauthorizedException(
        'Invalid email or password',
      );
    }

    const isPasswordValid = await bcrypt.compare(
      password,
      hash,
    );

    if (!isPasswordValid) {
      await this.logActivity(
        user.user_id,
        user.full_name,
        'LOGIN_FAILED',
        email,
      );

      throw new UnauthorizedException(
        'Invalid email or password',
      );
    }

    // Get assigned roles
    const rolesResult = await pool.query(
      `SELECT ar.role_name
       FROM user_role ur
       JOIN app_role ar ON ur.role_id = ar.role_id
       WHERE ur.user_id = $1`,
      [user.user_id],
    );

    const roles = rolesResult.rows.map(
      (row) => row.role_name,
    );

    // Generate unique session ID
    const tokenId = randomUUID();

    // Session expires after 24 hours
    const expiresAt = new Date(
      Date.now() + 24 * 60 * 60 * 1000,
    );

    const payload = {
      sub: user.user_id,
      email: user.email,
      roles,
      jti: tokenId,
    };

    const accessToken = await this.jwtService.signAsync(
      payload,
    );

    // Save session in database
    await pool.query(
      `INSERT INTO user_session
       (user_id, token_id, expires_at)
       VALUES ($1, $2, $3)`,
      [
        user.user_id,
        tokenId,
        expiresAt,
      ],
    );

    // Save successful login activity
    await this.logActivity(
      user.user_id,
      user.full_name,
      'LOGIN_SUCCESS',
      email,
    );

    return {
      message: 'Login successful',
      access_token: accessToken,
      token_type: 'Bearer',
      user: {
        user_id: user.user_id,
        full_name: user.full_name,
        email: user.email,
        roles,
      },
    };
  }

  // Logout
  async logout(user: {
    userId: number;
    sessionId: number;
  }) {
    const pool = this.databaseService.getPool();

    const result = await pool.query(
      `UPDATE user_session
       SET is_active = FALSE,
           logout_at = CURRENT_TIMESTAMP
       WHERE session_id = $1
         AND user_id = $2
         AND is_active = TRUE
       RETURNING user_id`,
      [
        user.sessionId,
        user.userId,
      ],
    );

    if (result.rowCount === 0) {
      throw new UnauthorizedException(
        'Session is already inactive',
      );
    }

    const userResult = await pool.query(
      `SELECT full_name, email
       FROM app_user
       WHERE user_id = $1`,
      [user.userId],
    );

    const account = userResult.rows[0];

    if (account) {
      await this.logActivity(
        user.userId,
        account.full_name,
        'LOGOUT',
        account.email,
      );
    }

    return {
      message: 'Logout successful',
    };
  }
}
