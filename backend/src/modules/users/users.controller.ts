import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';

import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

import { JwtAuthGuard } from '../auth/strategies/jwt-auth.guard';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private usersService: UsersService) {}

  // Get all users
  @Get()
  async findAll() {
    return this.usersService.findAll();
  }

  // Create a new user
  @Post()
  async createUser(@Body() createUserDto: CreateUserDto) {
    return this.usersService.createUser(createUserDto);
  }

  // Update an existing user
  @Put(':id')
  async updateUser(
    @Param('id', ParseIntPipe) userId: number,
    @Body() updateUserDto: UpdateUserDto,
  ) {
    return this.usersService.updateUser(userId, updateUserDto);
  }

  // Deactivate a user
  @Patch(':id/deactivate')
  async deactivateUser(
    @Param('id', ParseIntPipe) userId: number,
  ) {
    return this.usersService.deactivateUser(userId);
  }

  // Reactivate a user
  @Patch(':id/reactivate')
  async reactivateUser(
    @Param('id', ParseIntPipe) userId: number,
  ) {
    return this.usersService.reactivateUser(userId);
  }

  // Get roles assigned to a user
  @Get(':id/roles')
  async getUserRoles(
    @Param('id', ParseIntPipe) userId: number,
  ) {
    return this.usersService.getUserRoles(userId);
  }

  // Assign a role to a user
  @Post(':id/roles')
  async assignRole(
    @Param('id', ParseIntPipe) userId: number,
    @Body('role_id', ParseIntPipe) roleId: number,
  ) {
    return this.usersService.assignRole(userId, roleId);
  }

  // Remove a role from a user
  @Delete(':id/roles/:roleId')
  async removeRole(
    @Param('id', ParseIntPipe) userId: number,
    @Param('roleId', ParseIntPipe) roleId: number,
  ) {
    return this.usersService.removeRole(userId, roleId);
  }
}