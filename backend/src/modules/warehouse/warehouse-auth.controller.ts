import { Body, Controller, Get, Headers, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { WarehouseAuthService } from './warehouse-auth.service';

@Controller('warehouses/:id')
export class WarehouseAuthController {
  constructor(private readonly auth: WarehouseAuthService) {}

  @Post('login')
  login(@Param('id', ParseIntPipe) id: number, @Body() b: { password: string }) {
    return this.auth.login(id, b.password);
  }

  @Put('password')
  setPassword(@Param('id', ParseIntPipe) id: number, @Body() b: { adminKey: string; password: string }) {
    return this.auth.setPassword(id, b.adminKey, b.password);
  }

  @Get('dashboard')
  dashboard(@Param('id', ParseIntPipe) id: number, @Headers('authorization') header?: string) {
    return this.auth.dashboard(id, header);
  }
}