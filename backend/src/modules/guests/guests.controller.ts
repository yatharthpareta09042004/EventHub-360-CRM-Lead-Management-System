import { Body, Controller, Get, Param, Patch, Post, Query, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../common/roles.decorator';
import { GuestsService } from './guests.service';
import { AssignSeatingDto, CreateEventGuestDto, UpdateRsvpDto } from './dto/guests.dto';

@Controller('guests')
@UseGuards(JwtAuthGuard, RolesGuard)
export class GuestsController {
  constructor(private readonly guestsService: GuestsService) {}

  @Get()
  async listByEvent(@Query('eventId') eventId: string, @Request() req: any) {
    return this.guestsService.listByEvent(eventId, req.user.tenantId);
  }

  @Post()
  @Roles('Super Admin', 'Admin', 'Event Manager', 'Staff')
  async addGuest(@Body() dto: CreateEventGuestDto, @Request() req: any) {
    return this.guestsService.addGuestToEvent(dto, req.user);
  }

  @Patch(':guestId/rsvp')
  @Roles('Super Admin', 'Admin', 'Event Manager', 'Staff')
  async updateRsvp(@Param('guestId') guestId: string, @Body() dto: UpdateRsvpDto, @Request() req: any) {
    return this.guestsService.updateRsvp(guestId, dto, req.user);
  }

  @Post(':guestId/seating')
  @Roles('Super Admin', 'Admin', 'Event Manager', 'Staff')
  async assignSeating(@Param('guestId') guestId: string, @Body() dto: AssignSeatingDto, @Request() req: any) {
    return this.guestsService.assignSeating(guestId, dto, req.user);
  }
}
