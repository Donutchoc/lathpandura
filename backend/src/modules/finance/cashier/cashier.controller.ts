
import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
} from '@nestjs/common';
import { CashierService } from './cashier.service';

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
}
