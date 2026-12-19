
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

import { RolesService } from './roles.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';

@Controller('roles')
export class RolesController {
  constructor(private rolesService: RolesService) {}

  // Get all roles
  @Get()
  async findAll() {
    return this.rolesService.findAll();
  }

  // Get role by ID
  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) roleId: number,
  ) {
    return this.rolesService.findOne(roleId);
  }

  // Create a new role
  @Post()
  async createRole(@Body() createRoleDto: CreateRoleDto) {
    return this.rolesService.createRole(createRoleDto);
  }

  // Update an existing role
  @Put(':id')
  async updateRole(
    @Param('id', ParseIntPipe) roleId: number,
    @Body() updateRoleDto: UpdateRoleDto,
  ) {
    return this.rolesService.updateRole(roleId, updateRoleDto);
  }

  // Delete a role
  @Delete(':id')
  async deleteRole(
    @Param('id', ParseIntPipe) roleId: number,
  ) {
    return this.rolesService.deleteRole(roleId);
  }

  // Get permissions assigned to a role
  @Get(':id/permissions')
  async getRolePermissions(
    @Param('id', ParseIntPipe) roleId: number,
  ) {
    return this.rolesService.getRolePermissions(roleId);
  }

  // Assign permission to a role
  @Post(':id/permissions')
  async assignPermission(
    @Param('id', ParseIntPipe) roleId: number,
    @Body('permission_id', ParseIntPipe) permissionId: number,
  ) {
    return this.rolesService.assignPermission(
      roleId,
      permissionId,
    );
  }

  // Remove permission from a role
  @Delete(':id/permissions/:permissionId')
  async removePermission(
    @Param('id', ParseIntPipe) roleId: number,
    @Param('permissionId', ParseIntPipe)
    permissionId: number,
  ) {
    return this.rolesService.removePermission(
      roleId,
      permissionId,
    );
  }
}
