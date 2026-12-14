import { Body, Controller, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { RoutesService } from './routes.service';
import { CreateRouteDto } from './dto/create-route.dto';
import { CreateAreaDto } from './dto/create-area.dto';
import { AssignRouteDto } from './dto/assign-route.dto';

@Controller('routes')
export class RoutesController {
  constructor(private readonly service: RoutesService) {}

  @Post()
  create(@Body() dto: CreateRouteDto) {
    return this.service.createRoute(dto.routeName);
  }

  @Get()
  findAll() {
    return this.service.findAllRoutes();
  }

  @Post(':routeId/areas')
  addArea(
    @Param('routeId', ParseIntPipe) routeId: number,
    @Body() dto: CreateAreaDto,
  ) {
    return this.service.addArea(routeId, dto.areaName);
  }

  @Post(':routeId/assign')
  assign(
    @Param('routeId', ParseIntPipe) routeId: number,
    @Body() dto: AssignRouteDto,
  ) {
    return this.service.assignRoute(routeId, dto.salesRepId, dto.assignedFrom);
  }
}

@Controller('sales-reps')
export class SalesRepsController {
  constructor(private readonly service: RoutesService) {}

  @Get()
  list() {
    return this.service.findSalesReps();
  }
}