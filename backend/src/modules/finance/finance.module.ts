import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { RoutesController, SalesRepsController } from './routes.controller';
import { RoutesService } from './routes.service';

@Module({
  imports: [DatabaseModule],
  controllers: [RoutesController, SalesRepsController],
  providers: [RoutesService],
})
export class FinanceModule {}