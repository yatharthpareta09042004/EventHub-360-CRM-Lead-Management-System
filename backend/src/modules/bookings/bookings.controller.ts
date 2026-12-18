import { Controller, Get, Post, Patch, Body, Param, UseGuards, Request } from '@nestjs/common';
import { BookingsService } from './bookings.service';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../common/roles.decorator';
import { CreateBookingDto, CreateHoldDto } from './dto/bookings.dto';

@Controller('bookings')
@UseGuards(JwtAuthGuard, RolesGuard)
export class BookingsController {
  constructor(private bookingsService: BookingsService) {}

  @Get()
  async findAll(@Request() req: any) {
    return this.bookingsService.findAll(req.user.tenantId);
  }

  @Post()
  @Roles('Super Admin', 'Admin', 'Sales Manager', 'Event Manager')
  async create(@Body() dto: CreateBookingDto, @Request() req: any) {
    return this.bookingsService.create(dto, req.user);
  }

  @Patch(':id/confirm')
  @Roles('Super Admin', 'Admin', 'Sales Manager', 'Event Manager', 'Finance Manager')
  async confirm(@Param('id') id: string, @Request() req: any) {
    return this.bookingsService.confirm(id, req.user);
  }

  @Post(':id/hold')
  @Roles('Super Admin', 'Admin', 'Sales Manager', 'Event Manager')
  async hold(@Param('id') id: string, @Body() dto: CreateHoldDto, @Request() req: any) {
    return this.bookingsService.hold(id, dto, req.user);
  }

  @Get(':id/logs')
  async getLogs(@Param('id') id: string, @Request() req: any) {
    return this.bookingsService.getLogs(id, req.user.tenantId);
  }
}
