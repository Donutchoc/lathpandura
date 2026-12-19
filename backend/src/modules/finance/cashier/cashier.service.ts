
import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../../database/database.service';

@Injectable()
export class CashierService {
  constructor(private readonly db: DatabaseService) {}

  private get pool() {
    return this.db.getPool();
  }

  async findPendingHandovers() {
    const { rows } = await this.pool.query(`
      SELECT
        h.handover_id,
        h.handover_date,
        h.status,
        h.expected_cash,
        h.received_cash,
        h.cash_difference,
        sr.user_id AS sales_rep_id,
        sr.full_name AS sales_rep_name,
        c.user_id AS cashier_id,
        c.full_name AS cashier_name,
        COUNT(p.payment_id)::int AS total_payments,
        COALESCE(
          SUM(p.amount) FILTER (
            WHERE p.payment_method = 'CASH'
          ), 0
        ) AS cash_amount,
        COALESCE(
          SUM(p.amount) FILTER (
            WHERE p.payment_method = 'CHEQUE'
          ), 0
        ) AS cheque_amount
      FROM cashier_handover h
      JOIN app_user sr
        ON sr.user_id = h.sales_rep_id
      JOIN app_user c
        ON c.user_id = h.cashier_id
      LEFT JOIN handover_payment hp
        ON hp.handover_id = h.handover_id
      LEFT JOIN payment p
        ON p.payment_id = hp.payment_id
      WHERE h.status = 'PENDING'
      GROUP BY
        h.handover_id,
        sr.user_id,
        sr.full_name,
        c.user_id,
        c.full_name
      ORDER BY h.handover_date DESC
    `);

    return rows;
  }

  async findHandoverPayments(handoverId: number) {
    const { rows } = await this.pool.query(
      `
        SELECT
          p.payment_id,
          p.customer_id,
          cu.customer_name,
          p.amount,
          p.payment_method,
          p.payment_date,
          p.status,
          p.verified_by,
          p.verified_at,
          p.verification_remarks
        FROM cashier_handover h
        JOIN handover_payment hp
          ON hp.handover_id = h.handover_id
        JOIN payment p
          ON p.payment_id = hp.payment_id
        JOIN customer cu
          ON cu.customer_id = p.customer_id
        WHERE h.handover_id = $1
        ORDER BY p.payment_date ASC
      `,
      [handoverId],
    );

    const { rows: handovers } = await this.pool.query(
      `SELECT handover_id FROM cashier_handover WHERE handover_id = $1`,
      [handoverId],
    );

    if (handovers.length === 0) {
      throw new NotFoundException('Handover not found');
    }

    return rows;
  }
}
