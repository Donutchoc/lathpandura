import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InboundController } from './inbound.controller';
import { InventoryController } from './inventory.controller';
import { RequestsController } from './requests.controller';
import { SupplierController } from './supplier.controller';
import { WarehouseAuthController } from './warehouse-auth.controller';
import { WarehouseAuthService } from './warehouse-auth.service';
import { WarehouseController } from './warehouse.controller';
import { WarehouseService } from './warehouse.service';
import { LocationsController } from './locations.controller';
import { BatchesController } from './batches.controller';

@Module({
  imports: [DatabaseModule],
  controllers: [
    WarehouseController,
    WarehouseAuthController,
    SupplierController,
    InventoryController,
    RequestsController,
    InboundController,
    LocationsController,
    BatchesController,
  ],
  providers: [WarehouseService, WarehouseAuthService],
})
export class WarehouseModule {}