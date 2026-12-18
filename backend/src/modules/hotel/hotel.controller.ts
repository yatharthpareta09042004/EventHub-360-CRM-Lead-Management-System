import { Controller, Get, Post, Body, Param, Patch, UseGuards, Request } from '@nestjs/common';
import { HotelService } from './hotel.service';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../common/roles.decorator';
import { CreateReservationDto, CreateRoomDto, UpdateRoomStatusDto } from './dto/hotel.dto';

@Controller('hotel')
@UseGuards(JwtAuthGuard, RolesGuard)
export class HotelController {
  constructor(private hotelService: HotelService) {}

  @Get('rooms')
  async findAllRooms(@Request() req: any) {
    return this.hotelService.findAllRooms(req.user.tenantId, req.user.companyId);
  }

  @Post('rooms')
  @Roles('Super Admin', 'Admin', 'Event Manager')
  async createRoom(@Body() dto: CreateRoomDto, @Request() req: any) {
    return this.hotelService.createRoom(dto, req.user);
  }

  @Patch('rooms/:id/status')
  @Roles('Super Admin', 'Admin', 'Event Manager', 'Staff')
  async updateRoomStatus(
    @Param('id') id: string,
    @Body() dto: UpdateRoomStatusDto,
    @Request() req: any,
  ) {
    return this.hotelService.updateRoomStatus(id, dto.status, req.user);
  }

  @Get('reservations')
  async findAllReservations(@Request() req: any) {
    return this.hotelService.findAllReservations(req.user.tenantId, req.user.companyId);
  }

  @Post('reservations')
  @Roles('Super Admin', 'Admin', 'Event Manager', 'Sales Manager', 'Staff')
  async createReservation(@Body() dto: CreateReservationDto, @Request() req: any) {
    return this.hotelService.createReservation(dto, req.user);
  }
}
