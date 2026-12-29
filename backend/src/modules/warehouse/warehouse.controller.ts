
import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { WarehouseService } from './warehouse.service';
import type { WarehouseInput } from './warehouse.service';

@Controller('warehouses')
export class WarehouseController {
  constructor(private readonly service: WarehouseService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get('managers')
  findManagers() {
    return this.service.findManagers();
  }

  @Get(':id/stock')
  findStock(@Param('id', ParseIntPipe) id: number) {
    return this.service.findStock(id);
  }

  @Post()
  create(@Body() body: WarehouseInput) {
    return this.service.create(body);
  }

  @Put(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() body: WarehouseInput) {
    return this.service.update(id, body);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}
