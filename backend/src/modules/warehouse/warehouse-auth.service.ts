import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import { DatabaseService } from '../../database/database.service';

const same = (a: string, b: string) =>
  timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

const hash = (password: string, salt: string) => scryptSync(password, salt, 64).toString('hex');

@Injectable()
export class WarehouseAuthService {
  constructor(private readonly db: DatabaseService) {}

  async setPassword(id: number, adminKey: string, password: string) {
    if (!same(adminKey ?? '', this.env('ADMIN_KEY'))) throw new UnauthorizedException('Invalid admin key');
    if (!password || password.length < 8) throw new BadRequestException('Password needs at least 8 characters');
    const salt = randomBytes(16).toString('hex');
    await this.db.getPool().query(
      `INSERT INTO warehouse_access (warehouse_id, password_hash, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (warehouse_id)
       DO UPDATE SET password_hash = EXCLUDED.password_hash, updated_at = NOW()`,
      [id, `${salt}:${hash(password, salt)}`],
    );
  }

  async login(id: number, password: string) {
    const { rows } = await this.db.getPool().query(
      'SELECT password_hash FROM warehouse_access WHERE warehouse_id = $1', [id]);
    const [salt, saved] = rows[0]?.password_hash.split(':') ?? [];
    if (!saved || !same(hash(password ?? '', salt), saved)) {
      throw new UnauthorizedException('Wrong password, or no password set yet');
    }
    const payload = `${id}.${Date.now() + 8 * 60 * 60 * 1000}`;
    return { token: `${payload}.${this.sign(payload)}` };
  }

  verify(id: number, header?: string) {
    const [wid, expires, signature] = (header?.replace('Bearer ', '') ?? '').split('.');
    if (!signature || Number(wid) !== id || Number(expires) < Date.now() ||
        !same(signature, this.sign(`${wid}.${expires}`))) {
      throw new UnauthorizedException('Please log in again');
    }
  }

  async dashboard(id: number, header?: string) {
    this.verify(id, header);
    const { rows } = await this.db.getPool().query(
      `SELECT p.product_name AS product, i.quantity_on_hand AS quantity
       FROM inventory i JOIN product p ON p.product_id = i.product_id
       WHERE i.warehouse_id = $1 ORDER BY i.quantity_on_hand`, [id]);
    return rows;
  }

  private sign(value: string) {
    return createHmac('sha256', this.env('AUTH_SECRET')).update(value).digest('hex');
  }

  private env(name: string) {
    const value = process.env[name];
    if (!value) throw new Error(`${name} is missing in .env`);
    return value;
  }
}