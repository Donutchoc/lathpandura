import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { WarehouseService } from './warehouse.service';

@Controller('warehouses')
export class WarehouseController {
  constructor(private readonly service: WarehouseService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Post()
  create(@Body() b: { name: string; address: string }) {
    return this.service.create(b.name, b.address);
  }

  @Put(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() b: { name: string; address: string }) {
    return this.service.update(id, b.name, b.address);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}