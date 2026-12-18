import { Body, Controller, Get, Param, Patch, Post, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../common/roles.decorator';
import { UsersService } from './users.service';
import { CreateUserDto, UpdateUserRoleDto, UpdateUserStatusDto } from './dto/users.dto';

@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @Roles('Super Admin', 'Admin', 'Event Manager', 'Sales Manager', 'Finance Manager')
  async findAll(@Request() req: any) {
    return this.usersService.findAll(req.user.tenantId);
  }

  @Post()
  @Roles('Super Admin', 'Admin')
  async create(@Body() dto: CreateUserDto, @Request() req: any) {
    return this.usersService.create(dto, req.user);
  }

  @Patch(':id/role')
  @Roles('Super Admin', 'Admin')
  async updateRole(@Param('id') id: string, @Body() dto: UpdateUserRoleDto, @Request() req: any) {
    return this.usersService.updateRole(id, dto.roleName, req.user);
  }

  @Patch(':id/status')
  @Roles('Super Admin', 'Admin')
  async updateStatus(@Param('id') id: string, @Body() dto: UpdateUserStatusDto, @Request() req: any) {
    return this.usersService.updateStatus(id, dto.isActive, req.user);
  }
}
