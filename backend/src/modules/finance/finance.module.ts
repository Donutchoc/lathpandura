import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import {
  RoutesController,
  SalesRepsController,
} from './routes.controller';
import { RoutesService } from './routes.service';
import { CashierController } from './cashier/cashier.controller';
import { CashierService } from './cashier/cashier.service';

@Module({
  imports: [DatabaseModule],
  controllers: [
    RoutesController,
    SalesRepsController,
    CashierController,
  ],
  providers: [
    RoutesService,
    CashierService,
  ],
})
export class FinanceModule {}
