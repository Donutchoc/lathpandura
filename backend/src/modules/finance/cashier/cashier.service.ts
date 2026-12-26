
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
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

  async verifyPayment(
    paymentId: number,
    cashierId: number,
    newStatus: 'CONFIRMED' | 'REJECTED',
    remarks?: string,
  ) {
    if (!Number.isInteger(cashierId) || cashierId <= 0) {
      throw new BadRequestException('A valid cashierId is required');
    }

    if (
      newStatus === 'REJECTED' &&
      (!remarks || remarks.trim().length === 0)
    ) {
      throw new BadRequestException(
        'Remarks are required when rejecting a payment',
      );
    }

    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');

      const { rows } = await client.query(
        `
          SELECT
            p.payment_id,
            p.status AS payment_status,
            h.status AS handover_status,
            h.cashier_id,
            EXISTS (
              SELECT 1
              FROM user_role ur
              JOIN app_role ar
                ON ar.role_id = ur.role_id
              WHERE ur.user_id = $2
                AND ar.role_name = 'CASHIER'
            ) AS is_cashier
          FROM payment p
          JOIN handover_payment hp
            ON hp.payment_id = p.payment_id
          JOIN cashier_handover h
            ON h.handover_id = hp.handover_id
          WHERE p.payment_id = $1
          FOR UPDATE OF p, h
        `,
        [paymentId, cashierId],
      );

      if (rows.length === 0) {
        throw new NotFoundException(
          'Payment or associated handover not found',
        );
      }

      const payment = rows[0];

      if (!payment.is_cashier) {
        throw new ForbiddenException(
          'The specified user does not have the CASHIER role',
        );
      }

      if (String(payment.cashier_id) !== String(cashierId)) {
        throw new ForbiddenException(
          'This handover is assigned to another cashier',
        );
      }

      if (payment.handover_status !== 'PENDING') {
        throw new BadRequestException(
          'This handover is no longer pending',
        );
      }

      if (payment.payment_status !== 'PENDING') {
        throw new BadRequestException(
          'This payment has already been processed',
        );
      }

      const { rows: updatedRows } = await client.query(
        `
          UPDATE payment
          SET
            status = $1,
            verified_by = $2,
            verified_at = CURRENT_TIMESTAMP,
            verification_remarks = $3
          WHERE payment_id = $4
          RETURNING
            payment_id,
            status,
            verified_by,
            verified_at,
            verification_remarks
        `,
        [
          newStatus,
          cashierId,
          remarks?.trim() || null,
          paymentId,
        ],
      );

      await client.query('COMMIT');

      return {
        message:
          newStatus === 'CONFIRMED'
            ? 'Payment confirmed successfully'
            : 'Payment rejected successfully',
        payment: updatedRows[0],
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async approveHandover(
    handoverId: number,
    cashierId: number,
    receivedCash: number,
    remarks?: string,
  ) {
    if (!Number.isInteger(cashierId) || cashierId <= 0) {
      throw new BadRequestException('A valid cashierId is required');
    }

    if (
      receivedCash === undefined ||
      receivedCash === null ||
      !Number.isFinite(Number(receivedCash)) ||
      Number(receivedCash) < 0
    ) {
      throw new BadRequestException(
        'A valid non-negative receivedCash amount is required',
      );
    }

    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');

      const { rows: handovers } = await client.query(
        `
          SELECT
            handover_id,
            cashier_id,
            status,
            EXISTS (
              SELECT 1
              FROM user_role ur
              JOIN app_role ar
                ON ar.role_id = ur.role_id
              WHERE ur.user_id = $2
                AND ar.role_name = 'CASHIER'
            ) AS is_cashier
          FROM cashier_handover
          WHERE handover_id = $1
          FOR UPDATE
        `,
        [handoverId, cashierId],
      );

      if (handovers.length === 0) {
        throw new NotFoundException('Handover not found');
      }

      const handover = handovers[0];

      if (!handover.is_cashier) {
        throw new ForbiddenException(
          'The specified user does not have the CASHIER role',
        );
      }

      if (String(handover.cashier_id) !== String(cashierId)) {
        throw new ForbiddenException(
          'This handover is assigned to another cashier',
        );
      }

      if (handover.status !== 'PENDING') {
        throw new BadRequestException(
          'This handover has already been processed',
        );
      }

      const { rows: paymentSummary } = await client.query(
        `
          SELECT
            COUNT(p.payment_id)::int AS total_payments,
            COUNT(p.payment_id) FILTER (
              WHERE p.status = 'PENDING'
            )::int AS pending_payments,
            COALESCE(
              SUM(p.amount) FILTER (
                WHERE p.payment_method = 'CASH'
                  AND p.status = 'CONFIRMED'
              ), 0
            ) AS expected_cash
          FROM handover_payment hp
          JOIN payment p
            ON p.payment_id = hp.payment_id
          WHERE hp.handover_id = $1
        `,
        [handoverId],
      );

      const summary = paymentSummary[0];

      if (summary.total_payments === 0) {
        throw new BadRequestException(
          'Cannot approve a handover without payments',
        );
      }

      if (summary.pending_payments > 0) {
        throw new BadRequestException(
          'All payments must be confirmed or rejected before approving the handover',
        );
      }

      const { rows: updatedRows } = await client.query(
        `
          UPDATE cashier_handover
          SET
            status = 'APPROVED',
            expected_cash = $1,
            received_cash = $2,
            cash_difference = $2::numeric - $1::numeric,
            remarks = $3,
            approved_at = CURRENT_TIMESTAMP
          WHERE handover_id = $4
          RETURNING
            handover_id,
            status,
            expected_cash,
            received_cash,
            cash_difference,
            remarks,
            approved_at
        `,
        [
          summary.expected_cash,
          receivedCash,
          remarks?.trim() || null,
          handoverId,
        ],
      );

      await client.query('COMMIT');

      return {
        message: 'Handover approved successfully',
        handover: updatedRows[0],
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async findHandoverHistory(filters: {
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  salesRepId?: number;
  page?: number;
  limit?: number;
}) {
  const {
    status,
    dateFrom,
    dateTo,
    salesRepId,
    page = 1,
    limit = 10,
  } = filters;

  if (status && !['APPROVED', 'REJECTED'].includes(status)) {
    throw new BadRequestException('Invalid handover status');
  }

  if (!Number.isInteger(page) || page < 1) {
    throw new BadRequestException('Page must be a positive integer');
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new BadRequestException('Limit must be between 1 and 100');
  }

  if (salesRepId !== undefined &&
      (!Number.isInteger(salesRepId) || salesRepId <= 0)) {
    throw new BadRequestException('Invalid salesRepId');
  }

  const datePattern = /^\d{4}-\d{2}-\d{2}$/;

  if (dateFrom && !datePattern.test(dateFrom)) {
    throw new BadRequestException('dateFrom must use YYYY-MM-DD format');
  }

  if (dateTo && !datePattern.test(dateTo)) {
    throw new BadRequestException('dateTo must use YYYY-MM-DD format');
  }

  if (dateFrom && dateTo && dateFrom > dateTo) {
    throw new BadRequestException('dateFrom cannot be after dateTo');
  }

  const conditions: string[] = [
    `h.status IN ('APPROVED', 'REJECTED')`,
  ];
  const values: any[] = [];

  if (status) {
    values.push(status);
    conditions.push(`h.status = $${values.length}`);
  }

  if (dateFrom) {
    values.push(dateFrom);
    conditions.push(`h.handover_date >= $${values.length}::date`);
  }

  if (dateTo) {
    values.push(dateTo);
    conditions.push(
      `h.handover_date < ($${values.length}::date + INTERVAL '1 day')`,
    );
  }

  if (salesRepId !== undefined) {
    values.push(salesRepId);
    conditions.push(`h.sales_rep_id = $${values.length}`);
  }

  const whereClause = conditions.join(' AND ');

  const countResult = await this.pool.query(
    `
      SELECT COUNT(*)::int AS total
      FROM cashier_handover h
      WHERE ${whereClause}
    `,
    values,
  );

  const total = countResult.rows[0].total;
  const offset = (page - 1) * limit;

  const dataValues = [...values, limit, offset];

  const { rows } = await this.pool.query(
    `
      SELECT
        h.handover_id,
        h.handover_date,
        h.status,
        h.expected_cash,
        h.received_cash,
        h.cash_difference,
        h.remarks,
        h.approved_at,
        sr.user_id AS sales_rep_id,
        sr.full_name AS sales_rep_name,
        c.user_id AS cashier_id,
        c.full_name AS cashier_name,

        COUNT(p.payment_id)::int AS total_payments,

        COUNT(p.payment_id) FILTER (
          WHERE COALESCE(
            hp.payment_status_at_release,
            p.status
          ) = 'CONFIRMED'
        )::int AS confirmed_payments,

        COUNT(p.payment_id) FILTER (
          WHERE COALESCE(
            hp.payment_status_at_release,
            p.status
          ) = 'REJECTED'
        )::int AS rejected_payments,

        COALESCE(
          SUM(p.amount) FILTER (
            WHERE p.payment_method = 'CASH'
              AND COALESCE(
                hp.payment_status_at_release,
                p.status
              ) = 'CONFIRMED'
          ), 0
        ) AS confirmed_cash,

        COALESCE(
          SUM(p.amount) FILTER (
            WHERE p.payment_method = 'CHEQUE'
              AND COALESCE(
                hp.payment_status_at_release,
                p.status
              ) = 'CONFIRMED'
          ), 0
        ) AS confirmed_cheques

      FROM cashier_handover h

      JOIN app_user sr
        ON sr.user_id = h.sales_rep_id

      JOIN app_user c
        ON c.user_id = h.cashier_id

      LEFT JOIN handover_payment hp
        ON hp.handover_id = h.handover_id

      LEFT JOIN payment p
        ON p.payment_id = hp.payment_id

      WHERE ${whereClause}

      GROUP BY
        h.handover_id,
        sr.user_id,
        sr.full_name,
        c.user_id,
        c.full_name

      ORDER BY h.handover_date DESC, h.handover_id DESC

      LIMIT $${values.length + 1}
      OFFSET $${values.length + 2}
    `,
    dataValues,
  );

  return {
    data: rows,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

  async rejectHandover(
  handoverId: number,
  cashierId: number,
  remarks: string,
) {
  if (!Number.isInteger(cashierId) || cashierId <= 0) {
    throw new BadRequestException('A valid cashierId is required');
  }

  if (!remarks || remarks.trim().length === 0) {
    throw new BadRequestException(
      'Rejection remarks are required',
    );
  }

  const client = await this.pool.connect();

  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      `
        SELECT
          handover_id,
          cashier_id,
          status,
          EXISTS (
            SELECT 1
            FROM user_role ur
            JOIN app_role ar
              ON ar.role_id = ur.role_id
            WHERE ur.user_id = $2
              AND ar.role_name = 'CASHIER'
          ) AS is_cashier
        FROM cashier_handover
        WHERE handover_id = $1
        FOR UPDATE
      `,
      [handoverId, cashierId],
    );

    if (rows.length === 0) {
      throw new NotFoundException('Handover not found');
    }

    const handover = rows[0];

    if (!handover.is_cashier) {
      throw new ForbiddenException(
        'The specified user does not have the CASHIER role',
      );
    }

    if (String(handover.cashier_id) !== String(cashierId)) {
      throw new ForbiddenException(
        'This handover is assigned to another cashier',
      );
    }

    if (handover.status !== 'PENDING') {
      throw new BadRequestException(
        'Only pending handovers can be rejected',
      );
    }

    const { rows: updatedRows } = await client.query(
      `
        UPDATE cashier_handover
        SET
          status = 'REJECTED',
          remarks = $1
        WHERE handover_id = $2
        RETURNING
          handover_id,
          status,
          expected_cash,
          received_cash,
          cash_difference,
          remarks,
          handover_date
      `,
      [remarks.trim(), handoverId],
    );

    await client.query(
      `
        UPDATE handover_payment hp
        SET
          released_at = CURRENT_TIMESTAMP,
          payment_status_at_release = p.status
        FROM payment p
        WHERE hp.payment_id = p.payment_id
          AND hp.handover_id = $1
          AND hp.released_at IS NULL
      `,
      [handoverId],
    );

    await client.query('COMMIT');

    return {
      message: 'Handover rejected successfully',
      handover: updatedRows[0],
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
}
