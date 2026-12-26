
import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
} from '@nestjs/common';
import { CashierService } from './cashier.service';
import { Query } from '@nestjs/common';

interface VerifyPaymentDto {
  cashierId: number;
  remarks?: string;
}

interface ApproveHandoverDto {
  cashierId: number;
  receivedCash: number;
  remarks?: string;
}

interface RejectHandoverDto {
  cashierId: number;
  remarks: string;
}

@Controller('finance/cashier')
export class CashierController {
  constructor(
    private readonly cashierService: CashierService,
  ) {}

  @Get('handovers/pending')
  findPendingHandovers() {
    return this.cashierService.findPendingHandovers();
  }

  @Get('handovers/:handoverId/payments')
  findHandoverPayments(
    @Param('handoverId', ParseIntPipe) handoverId: number,
  ) {
    return this.cashierService.findHandoverPayments(handoverId);
  }

  @Patch('payments/:paymentId/confirm')
  confirmPayment(
    @Param('paymentId', ParseIntPipe) paymentId: number,
    @Body() body: VerifyPaymentDto,
  ) {
    return this.cashierService.verifyPayment(
      paymentId,
      body.cashierId,
      'CONFIRMED',
      body.remarks,
    );
  }

  @Patch('payments/:paymentId/reject')
  rejectPayment(
    @Param('paymentId', ParseIntPipe) paymentId: number,
    @Body() body: VerifyPaymentDto,
  ) {
    return this.cashierService.verifyPayment(
      paymentId,
      body.cashierId,
      'REJECTED',
      body.remarks,
    );
  }

  @Patch('handovers/:handoverId/approve')
  approveHandover(
    @Param('handoverId', ParseIntPipe) handoverId: number,
    @Body() body: ApproveHandoverDto,
  ) {
    return this.cashierService.approveHandover(
      handoverId,
      body.cashierId,
      body.receivedCash,
      body.remarks,
    );
  }

  @Get('handovers/history')
    findHandoverHistory(
      @Query('status') status?: string,
      @Query('dateFrom') dateFrom?: string,
      @Query('dateTo') dateTo?: string,
      @Query('salesRepId') salesRepId?: string,
      @Query('page') page?: string,
      @Query('limit') limit?: string,
    ) {
      return this.cashierService.findHandoverHistory({
        status,
        dateFrom,
        dateTo,
        salesRepId: salesRepId ? Number(salesRepId) : undefined,
        page: page ? Number(page) : 1,
        limit: limit ? Number(limit) : 10,
      });
    }

  @Patch('handovers/:handoverId/reject')
    rejectHandover(
      @Param('handoverId', ParseIntPipe) handoverId: number,
      @Body() body: RejectHandoverDto,
    ) {
      return this.cashierService.rejectHandover(
        handoverId,
        body.cashierId,
        body.remarks,
      );
    }
}
