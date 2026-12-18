import { Body, Controller, Get, Param, Patch, Post, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../common/roles.decorator';
import { FleetService } from './fleet.service';
import { CreateTripDto, CreateVehicleDto, UpdateTripStatusDto } from './dto/fleet.dto';

@Controller('fleet')
@UseGuards(JwtAuthGuard, RolesGuard)
export class FleetController {
  constructor(private readonly fleetService: FleetService) {}

  @Get('vehicles')
  async listVehicles() {
    return this.fleetService.listVehicles();
  }

  @Post('vehicles')
  @Roles('Super Admin', 'Admin', 'Event Manager')
  async createVehicle(@Body() dto: CreateVehicleDto, @Request() req: any) {
    return this.fleetService.createVehicle(dto, req.user);
  }

  @Get('trips')
  async listTrips(@Request() req: any) {
    return this.fleetService.listTrips(req.user.tenantId);
  }

  @Post('trips')
  @Roles('Super Admin', 'Admin', 'Event Manager', 'Staff')
  async createTrip(@Body() dto: CreateTripDto, @Request() req: any) {
    return this.fleetService.createTrip(dto, req.user);
  }

  @Patch('trips/:id/status')
  @Roles('Super Admin', 'Admin', 'Event Manager', 'Staff')
  async updateTripStatus(@Param('id') id: string, @Body() dto: UpdateTripStatusDto, @Request() req: any) {
    return this.fleetService.updateTripStatus(id, dto.status, req.user);
  }
}
