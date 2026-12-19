
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  ParseIntPipe,
} from '@nestjs/common';

import { PermissionsService } from './permissions.service';
import { CreatePermissionDto } from './dto/create-permission.dto';
import { UpdatePermissionDto } from './dto/update-permission.dto';

@Controller('permissions')
export class PermissionsController {
  constructor(
    private permissionsService: PermissionsService,
  ) {}

  // Get all permissions
  @Get()
  async findAll() {
    return this.permissionsService.findAll();
  }

  // Get one permission
  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) permissionId: number,
  ) {
    return this.permissionsService.findOne(permissionId);
  }

  // Create a permission
  @Post()
  async createPermission(
    @Body() createPermissionDto: CreatePermissionDto,
  ) {
    return this.permissionsService.createPermission(
      createPermissionDto,
    );
  }

  // Update a permission
  @Put(':id')
  async updatePermission(
    @Param('id', ParseIntPipe) permissionId: number,
    @Body() updatePermissionDto: UpdatePermissionDto,
  ) {
    return this.permissionsService.updatePermission(
      permissionId,
      updatePermissionDto,
    );
  }

  // Delete a permission
  @Delete(':id')
  async deletePermission(
    @Param('id', ParseIntPipe) permissionId: number,
  ) {
    return this.permissionsService.deletePermission(
      permissionId,
    );
  }
}
