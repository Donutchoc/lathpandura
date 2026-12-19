
import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../../../database/database.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private databaseService: DatabaseService,
  ) {
    const secret = configService.get<string>('JWT_SECRET');

    if (!secret) {
      throw new Error('JWT_SECRET is not configured');
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  async validate(payload: any) {
    if (!payload.sub || !payload.email || !payload.jti) {
      throw new UnauthorizedException('Invalid token');
    }

    // Check whether the session is active
    const result = await this.databaseService.getPool().query(
      `SELECT session_id
       FROM user_session
       WHERE token_id = $1
         AND user_id = $2
         AND is_active = TRUE
         AND expires_at > CURRENT_TIMESTAMP`,
      [
        payload.jti,
        payload.sub,
      ],
    );

    if (result.rows.length === 0) {
      throw new UnauthorizedException(
        'Session expired or inactive',
      );
    }

    return {
      userId: payload.sub,
      email: payload.email,
      roles: payload.roles || [],
      sessionId: result.rows[0].session_id,
    };
  }
}
